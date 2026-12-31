"""Merges reviewed note files into data/working/answer-notes-v1.

Usage: import_answer_notes.py [--how] <folder> [personal question file]
With --how the folder holds how-*.json (how to solve a question) and only those are merged.
The folder holds out-*.json (why an option is wrong) and words-*.json (words of a question).
Files named *-P.json belong to the personal question file, which never enters the repository.
"""
import json
import sys
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / 'data' / 'working'


def read(path):
    return json.loads(Path(path).read_text(encoding='utf-8'))


def write(path, value):
    Path(path).write_text(json.dumps(value, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')


def groups_of(value):
    return value['groups'] if isinstance(value, dict) else value


def by_question(words, groups):
    """Words listed for a whole text are shared out among its questions."""
    result = dict(words)
    for group in groups:
        listed = result.pop(group['group_id'], None)
        if listed is None:
            continue
        ids = [question['question_id'] for question in group['questions']]
        for index, question_id in enumerate(ids):
            result[question_id] = listed[index::len(ids)]
    return result


def check(groups, wrong, words):
    for group in groups:
        for question in group['questions']:
            key = question['question_id']
            assert words.get(key), f'no words: {key}'
            if question.get('options'):
                expected = {option['key'] for option in question['options']} - {question['answer']}
                assert set(wrong.get(key, {})) == expected, f'notes: {key}'
    for key, listed in words.items():
        for word in listed:
            assert word['zh'] in word['example']['zh'], (key, word['zh'])
            assert all([word['pinyin'], word['ko'], word['example']['pinyin'], word['example']['ko']]), key


HOW_FILE = DATA / 'answer-notes-v1' / 'how.json'


def strings(value):
    if isinstance(value, str):
        return [value]
    if isinstance(value, dict):
        return [text for key, item in value.items() if key != 'ko' for text in strings(item)]
    if isinstance(value, list):
        return [text for item in value for text in strings(item)]
    return []


def check_how(how, sources):
    """Every question has its steps, and the quoted words are really in that question."""
    assert set(how) == set(sources), set(how) ^ set(sources)
    for key, value in how.items():
        assert set(value) == {'clue', 'clue_ko', 'steps'}, key
        assert value['clue'] and any(value['clue'] in text for text in sources[key]), key
        assert value['clue_ko'] and 2 <= len(value['steps']) <= 3 and all(value['steps']), key


def question_sources(groups):
    return {
        question['question_id']: strings({**group, 'questions': question})
        for group in groups
        for question in group['questions']
    }


def import_how(folder, personal=None):
    """The folder holds how-*.json; how-P.json belongs to the personal question file."""
    how = {}
    for path in sorted(Path(folder).glob('how-*.json')):
        if path.stem != 'how-P':
            how.update(read(path))
    groups = groups_of(read(DATA / 'bct-b-v1' / 'listening.json')) + groups_of(read(DATA / 'bct-b-v1' / 'reading.json'))
    items = read(DATA / 'tsc-daily-v1' / 'items.json')
    check_how(how, question_sources(groups) | {item['item_id']: strings(item) for item in items})
    write(HOW_FILE, dict(sorted(how.items())))
    print(len(how), 'questions with steps')
    if personal:
        value = read(personal)
        own = read(Path(folder) / 'how-P.json')
        check_how(own, question_sources(value['groups']))
        for group in value['groups']:
            for question in group['questions']:
                question['how'] = own[question['question_id']]
        write(personal, value)
        print('personal:', len(own), 'questions with steps')


def main(folder, personal=None):
    folder = Path(folder)
    notes, words = {}, {}
    for path in sorted(folder.glob('out-*.json')):
        if path.stem == 'out-P':
            continue
        for key, value in read(path).items():
            notes[key] = value if 'wrong' in value else {'wrong': value}
    for path in sorted(folder.glob('words-*.json')):
        if path.stem != 'words-P':
            words.update(read(path))
    groups = groups_of(read(DATA / 'bct-b-v1' / 'listening.json')) + groups_of(read(DATA / 'bct-b-v1' / 'reading.json'))
    words = by_question(words, groups)
    check(groups, {key: value['wrong'] for key, value in notes.items()}, words)
    items = {item['item_id']: item for item in read(DATA / 'tsc-daily-v1' / 'items.json')}
    known = set(items) | {question['question_id'] for group in groups for question in group['questions']}
    assert set(notes) <= known and set(words) <= known
    assert set(items) <= set(words), sorted(set(items) - set(words))
    for key, item in items.items():
        if item['kind'] == 'reply':
            assert notes[key]['why'] and len(notes[key]['wrong']) == len(item['options']) - 1, key
    write(DATA / 'answer-notes-v1' / 'notes.json', dict(sorted(notes.items())))
    write(DATA / 'answer-notes-v1' / 'words.json', dict(sorted(words.items())))
    print(len(notes), 'questions with notes,', len({word['zh'] for listed in words.values() for word in listed}), 'words')

    if personal:
        value = read(personal)
        own = by_question(read(folder / 'words-P.json'), value['groups'])
        wrong = read(folder / 'out-P.json')
        check(value['groups'], wrong, own)
        for group in value['groups']:
            for question in group['questions']:
                question['words'] = own[question['question_id']]
                if question['question_id'] in wrong:
                    question['wrong'] = wrong[question['question_id']]
        write(personal, value)
        print('personal:', len(own), 'questions')


if __name__ == '__main__':
    if sys.argv[1] == '--how':
        import_how(*sys.argv[2:])
    else:
        main(*sys.argv[1:])
