"""Builds the TSC choice questions of the daily set from existing working data.

TSC is a speaking test without choices. These items turn its questions and the
project's own reference answers into something a widget can ask with buttons.
"""
import json
import re
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / 'data' / 'working'
OUT = DATA / 'tsc-daily-v1' / 'items.json'

# question: two other questions whose first line is clearly wrong here (chosen by hand)
REPLIES = """
1:56,40 2:5,24 3:16,65 4:3,15 5:50,41 6:56,64 7:13,12 8:79,40 9:10,13 10:66,45
11:12,103 12:11,70 13:16,41 14:15,22 15:17,68 16:17,64 17:16,40 18:17,24 19:61,62 20:70,12
21:64,63 22:5,81 23:22,68 24:25,29 25:37,50 26:57,65 27:23,71 28:43,57 29:82,42 30:45,67
31:44,64 32:62,53 33:79,62 34:35,65 35:29,50 36:29,61 37:40,57 38:48,40 39:3,38 40:47,71
41:49,45 42:17,40 43:46,40 44:17,24 45:40,68 46:43,50 47:40,41 48:50,26 49:40,50 50:49,48
51:46,50 52:70,40 53:54,65 54:48,7 55:47,39 56:55,57 57:58,81 58:65,81 59:65,62 60:62,70
61:63,67 62:63,66 63:61,64 64:63,70 65:62,59 66:19,61 67:61,19 68:64,15 69:71,5 70:64,68
71:19,26 72:46,57 73:70,63 74:82,50 75:102,66 76:70,11 77:78,23 78:77,71 79:47,3 80:40,46
81:12,13 82:58,103 83:61,40 84:47,46 101:5,106 102:75,66 103:57,11 104:50,49 105:26,40
106:50,104 107:46,108 108:64,63 109:48,46 110:48,106 111:48,106
"""

# Corrections whose wrong sentence is wrong without knowing the speaker's situation.
MISTAKES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 16, 17, 18, 19, 20, 21, 23]

# (pattern, blank, wrong choices, explanation); earlier rules are preferred.
RULES = [
    (r'只有.*才', '只有', ['只要', '虽然', '不但'], '뒤에 才가 있으므로 只有입니다. 只有…才…는 ‘~해야만 ~하다’, 只要는 就와 짝입니다.'),
    (r'只要.*就', '只要', ['只有', '虽然', '不但'], '뒤에 就가 있으므로 只要입니다. 只要…就…는 ‘~하기만 하면 ~하다’, 只有는 才와 짝입니다.'),
    (r'(不但|不仅).*而且', '而且', ['但是', '如果', '所以'], '不但…而且…는 ‘~뿐만 아니라 ~하기도 하다’입니다.'),
    (r'(没有|不是).*而是', '而是', ['所以', '如果', '虽然'], '앞을 부정하고 뒤를 말할 때 不是(没有)…而是…를 씁니다.'),
    (r'虽然.*但是', '但是', ['所以', '因为', '如果'], '虽然…但是…는 ‘비록 ~하지만 ~하다’입니다.'),
    (r'虽然.*可是', '可是', ['所以', '因为', '如果'], '虽然…可是…는 ‘비록 ~하지만 ~하다’입니다.'),
    (r'如果.*就', '如果', ['虽然', '不但', '比如'], '如果…就…는 ‘만약 ~하면 ~하다’입니다.'),
    (r'一边.*一边', '一边', ['一共', '一定', '一直'], '一边…一边…는 두 동작을 동시에 할 때 씁니다.'),
    (r'先.*然后', '然后', ['但是', '虽然', '如果'], '先…然后…는 ‘먼저 ~하고 그다음 ~하다’입니다.'),
    (r'因为.*所以', '所以', ['但是', '虽然', '如果'], '因为…所以…는 ‘~하기 때문에 그래서 ~하다’입니다.'),
    (r'^对我来说|对我来说', '对我来说', ['听我来说', '比我来说', '把我来说'], '‘나에게는’은 对我来说입니다.'),
    (r'^不过', '不过', ['所以', '因为', '比如'], '앞말과 반대되는 내용이 이어지므로 不过(하지만)입니다.'),
    (r'^比如', '比如', ['但是', '总之', '虽然'], '앞말의 구체적인 예를 들고 있으므로 比如(예를 들어)입니다.'),
    (r'^总之', '总之', ['比如', '虽然', '如果'], '앞의 내용을 한 문장으로 마무리하므로 总之(결론적으로)입니다.'),
    (r'^因为', '因为', ['所以', '但是', '比如'], '앞말의 이유를 설명하므로 因为(왜냐하면)입니다.'),
    (r'^所以', '所以', ['因为', '比如', '虽然'], '앞 내용의 결과이므로 所以(그래서)입니다.'),
]
# word: (meaning, when it is used); shown when the word was the wrong choice
USES = {
    '只有': ('~해야만', '꼭 필요한 조건 하나를 말할 때 쓰고, 뒤에 才가 옵니다.'),
    '只要': ('~하기만 하면', '그것만으로 충분한 조건을 말할 때 쓰고, 뒤에 就가 옵니다.'),
    '虽然': ('비록 ~하지만', '앞부분에 쓰고, 뒤에 但是나 可是처럼 반대되는 말이 이어집니다.'),
    '不但': ('~뿐만 아니라', '앞부분에 쓰고, 뒤에 而且나 也로 내용을 더합니다.'),
    '但是': ('하지만', '앞말과 반대되는 내용을 이을 때 씁니다.'),
    '可是': ('하지만', '앞말과 반대되는 내용을 이을 때 씁니다.'),
    '不过': ('하지만', '앞말과 반대되는 내용을 이을 때 씁니다.'),
    '如果': ('만약', '아직 일어나지 않은 일을 가정할 때 쓰고, 뒤에 就가 자주 옵니다.'),
    '所以': ('그래서', '앞에서 이유를 말하고 그 결과를 이을 때 씁니다.'),
    '因为': ('왜냐하면', '이유를 말할 때 씁니다.'),
    '而且': ('게다가', '같은 방향의 내용을 더할 때 씁니다.'),
    '而是': ('~이 아니라 ~이다', '앞에서 부정한 것 대신 맞는 것을 말할 때 씁니다.'),
    '然后': ('그다음에', '순서를 말할 때 씁니다.'),
    '比如': ('예를 들어', '구체적인 예를 들 때 씁니다.'),
    '总之': ('결론적으로', '앞에서 한 말을 마지막에 정리할 때 씁니다.'),
    '一边': ('~하면서', '두 동작을 동시에 할 때 두 번 씁니다.'),
    '一共': ('모두 합쳐서', '수량을 합할 때 쓰는 말입니다.'),
    '一定': ('반드시', '확신이나 의지를 나타내는 말입니다.'),
    '一直': ('줄곧', '상태나 동작이 계속될 때 쓰는 말입니다.'),
    '对我来说': ('나에게는', '자기 입장에서 말할 때 씁니다.'),
    '听我来说': ('', '이런 표현은 없습니다. ‘나에게는’은 对…来说의 틀로만 씁니다.'),
    '比我来说': ('', '이런 표현은 없습니다. 比는 둘을 비교할 때 씁니다.'),
    '把我来说': ('', '이런 표현은 없습니다. 把는 목적어를 동사 앞으로 옮길 때 씁니다.'),
}
# Korean lines written for answers whose translation is not split sentence by sentence.
KOREAN = {
    '不太多，一共只有八个人。': '많지 않아요. 모두 여덟 명뿐이에요.',
    '不好意思，我没想到会超重。': '죄송해요. 무게가 초과될 줄 몰랐어요.',
    '不好意思，我还没买。': '죄송해요. 아직 안 샀어요.',
    '不好意思，还差一点儿。': '죄송해요. 아직 조금 남았어요.',
    '不好意思，这个颜色小一号的已经卖完了。': '죄송합니다. 이 색은 한 치수 작은 것이 다 팔렸어요.',
    '你好，我要买一张明天上午九点去上海的火车票。': '안녕하세요. 내일 오전 9시 상하이행 기차표 한 장 주세요.',
    '你好，请给我两杯咖啡，一杯热的，一杯冰的。': '안녕하세요. 커피 두 잔 주세요. 하나는 따뜻한 것, 하나는 차가운 것으로요.',
    '别客气，恭喜你们！': '별말씀을요. 두 분 축하해요!',
    '别紧张，第一天上班大家都这样。': '긴장하지 마세요. 첫 출근 날은 다들 그래요.',
    '可以啊，我们一起整理吧。': '좋아요. 같이 정리해요.',
    '可以啊，没问题。': '그럼요, 문제없어요.',
    '哎呀，不好意思，我忘带了。': '아이고, 죄송해요. 깜빡하고 안 가져왔어요.',
    '因为今天上午有一个很重要的会议。': '오늘 오전에 아주 중요한 회의가 있어서요.',
    '太好了，谢谢你！': '정말 좋아요, 고마워요!',
    '好啊，我正好想出去活动活动。': '좋아요. 마침 나가서 몸을 좀 움직이고 싶었어요.',
    '好的，不过我唱得不太好，你们别笑我。': '네. 그런데 잘 못 부르니까 웃지 마세요.',
    '对不起，让你找了这么久。': '미안해요. 이렇게 오래 찾게 했네요.',
    '当然可以，你把资料发给我吧。': '당연히 되죠. 자료를 저에게 보내 주세요.',
    '当然可以，没问题。': '당연히 되죠. 문제없어요.',
    '当然可以，身体健康最重要。': '당연히 되죠. 건강이 제일 중요해요.',
    '我也想吃，可是现在走不开。': '저도 먹고 싶은데 지금 자리를 비울 수 없어요.',
    '我喝果汁吧。': '저는 주스 마실게요.',
    '我喝茶吧，谢谢你。': '저는 차 마실게요. 고마워요.',
    '我还有一些工作没做完。': '아직 끝내지 못한 일이 좀 있어요.',
    '是啊，我昨天在停车场看到了。': '맞아요. 어제 주차장에서 봤어요.',
    '是啊，最近确实有点儿累。': '맞아요. 요즘 정말 좀 피곤해요.',
    '是的，我非常喜欢吃甜的东西。': '네, 저는 단것을 아주 좋아해요.',
    '最近我真的很忙。': '요즘 정말 바빠요.',
    '有啊，我们上个星期还打过电话呢。': '있죠. 지난주에도 통화했어요.',
    '没关系，别担心。': '괜찮아요. 걱정하지 마세요.',
    '没关系，工作更重要。': '괜찮아요. 일이 더 중요하죠.',
    '没问题，让我看看。': '문제없어요. 어디 볼게요.',
    '真不好意思，我现在恐怕不行。': '정말 죄송해요. 지금은 안 될 것 같아요.',
    '真可惜，没想到这么快就卖完了。': '정말 아쉽네요. 이렇게 빨리 매진될 줄 몰랐어요.',
    '真的吗？太厉害了，恭喜你！': '정말요? 대단해요, 축하해요!',
    '知道了，妈妈，对不起。': '알겠어요, 엄마. 죄송해요.',
    '谢谢你，你来得正好。': '고마워요. 마침 잘 왔어요.',
    '谢谢你，我自己也很满意。': '고마워요. 저도 아주 마음에 들어요.',
    '谢谢，其实我自己也没想到。': '고마워요. 사실 저도 생각 못 했어요.',
    '谢谢，听你这么说我真高兴。': '고마워요. 그렇게 말해 주니 정말 기뻐요.',
    '需要，那就麻烦你了。': '네, 필요해요. 그럼 부탁할게요.',
    '所以今天晚上的课我恐怕去不了了，想跟您请个假。': '그래서 오늘 저녁 수업은 못 갈 것 같아 결석을 말씀드리려고 합니다.',
    '如果他到时候还没回来，您就先开车吧，我们坐下一班车。': '만약 그때까지 그가 안 돌아오면 먼저 출발하세요. 저희는 다음 차를 탈게요.',
    '不过你别太伤心，你已经很努力了，一次考试没通过并不能说明你的能力不够。': '하지만 너무 속상해하지 마세요. 이미 열심히 했고, 시험 한 번 떨어졌다고 능력이 부족한 것은 아니에요.',
    '所以你以后能不能尽量早一点儿回来？': '그러니 앞으로 되도록 조금 일찍 들어와 줄 수 있어요?',
    '如果没有同样的鞋，那就请给我退款吧。': '만약 같은 신발이 없으면 환불해 주세요.',
    '如果大号的已经卖完了，那就请帮我退款吧。': '만약 큰 치수가 다 팔렸으면 환불해 주세요.',
    '不过对我来说，还是好处更多，因为遇到困难的时候，家人是最大的力量。': '하지만 저에게는 그래도 장점이 더 많습니다. 어려울 때 가족이 가장 큰 힘이 되기 때문입니다.',
    '只要养成这样的习惯，网络就能真正帮助我们。': '이런 습관만 기르면 인터넷은 정말로 우리에게 도움이 됩니다.',
}

# The first sentence alone would not answer these questions, so the right choice says more.
FULLER = {
    'P3-008': (
        '太好了，谢谢你！我要一杯冰咖啡。',
        'tài hǎo le， xiè xie nǐ！ wǒ yào yì bēi bīng kā fēi。',
        '정말 좋아요, 고마워요! 저는 아이스커피 한 잔 할게요.',
    ),
    'P3-025': (
        '对不起，我刚才去三楼开会了。',
        'duì bu qǐ， wǒ gāng cái qù sān lóu kāi huì le。',
        '미안해요. 방금 삼 층에 회의하러 갔었어요.',
    ),
    'P3-037': (
        '谢谢你的关心，我都已经准备好了。',
        'xiè xie nǐ de guān xīn， wǒ dōu yǐ jīng zhǔn bèi hǎo le。',
        '신경 써 주셔서 감사합니다. 이미 다 준비했어요.',
    ),
    'P3-079': (
        '别担心，我们两个人一起用我的雨伞吧。',
        'bié dān xīn， wǒ men liǎng gè rén yì qǐ yòng wǒ de yǔ sǎn ba。',
        '걱정하지 마세요. 우리 둘이 제 우산을 같이 써요.',
    ),
    'P3-082': (
        '我在看一本汉语语法书，当然可以借给你。',
        'wǒ zài kàn yì běn hàn yǔ yǔ fǎ shū， dāng rán kě yǐ jiè gěi nǐ。',
        '저는 중국어 문법책을 보고 있어요. 물론 빌려드릴 수 있어요.',
    ),
}

# Wording that fits the item better than what the rules or the sources give.
MEANING = {'TD-P3-070': '여기에서 수업을 들은 지 얼마나 되었습니까?', 'TD-lm-007': '저는 2001년에 입사했습니다.'}
WHY = {'TD-P5-002': '如果…会…는 ‘만약 ~하면 ~할 것이다’입니다. 식구가 많은 경우를 가정했습니다.'}

STOP = '。！？'


def load(*parts):
    return json.loads(DATA.joinpath(*parts).read_text(encoding='utf-8'))


def tidy(pinyin):
    return re.sub(r'\s+([，。！？、；：])', r'\1', pinyin).strip()


def sentences(text, stops=STOP):
    return [part.strip() for part in re.findall(rf'[^{stops}]+[{stops}]+', text)]


def spread(options, answer, seed):
    """Puts the right choice at a position that does not follow a visible order."""
    rest = [item for item in options if item is not answer]
    rest.insert((seed * 7 + seed // 3) % (len(rest) + 1), answer)
    return [{'key': 'ABCD'[index], **item} for index, item in enumerate(rest)]


def main():
    questions = load('app-fixtures', 'text-parts-v1', 'questions.json') + load('lecture-review-v1', 'questions.json')
    answers = {
        item['target_id']: item
        for item in load('reference-answers-v1', 'reference-answers.json') + load('lecture-review-v1', 'reference-answers.json')
    }
    by_id = {item['question_id']: item for item in questions}

    def full(question_id):
        answer = answers[question_id]
        zh = sentences(answer['answer_zh'])
        pinyin = sentences(tidy(answer['answer_pinyin']))
        korean = sentences(answer['answer_ko'], '.!?')
        assert len(zh) == len(pinyin), question_id
        return zh, pinyin, korean if len(korean) == len(zh) else None

    def reply(question_id):
        first = answers[question_id]['structure_segments'][0]['content']
        zh, pinyin, korean = full(question_id)
        count = len(sentences(first))
        assert ''.join(zh[:count]) == first, question_id
        return {'zh': first, 'pinyin': ' '.join(pinyin[:count]), 'ko': ' '.join(korean[:count]) if korean else KOREAN[first]}

    def speak(question_id):
        question, answer = by_id[question_id], answers[question_id]
        return {
            'part': question['part'],
            'zh': question['question_zh'], 'pinyin': tidy(question['question_pinyin']), 'ko': question['question_ko'],
            'answer_zh': answer['answer_zh'], 'answer_pinyin': tidy(answer['answer_pinyin']), 'answer_ko': answer['answer_ko'],
        }

    items = []

    def add(kind, source, seed, **fields):
        options, answer = fields.pop('options'), fields.pop('answer')
        placed = spread(options, answer, seed)
        key = next(item['key'] for item in placed if item['zh'] == answer['zh'])
        items.append({'item_id': f'TD-{source}', 'kind': kind, **fields, 'options': placed, 'answer': key})

    for number, (left, right) in [
        (int(a), b.split(',')) for a, b in re.findall(r'(\d+):(\S+)', REPLIES)
    ]:
        ids = [f'P3-{int(value):03d}' for value in (number, left, right)]
        question, choices = by_id[ids[0]], [reply(value) for value in ids]
        if ids[0] in FULLER:
            choices[0] = dict(zip(('zh', 'pinyin', 'ko'), FULLER[ids[0]]))
        add('reply', ids[0], number, speak=speak(ids[0]), context=None, context_ko=None,
            text={'zh': question['question_zh'], 'pinyin': tidy(question['question_pinyin']), 'ko': question['question_ko']},
            options=choices, answer=choices[0],
            explanation='말을 듣고 바로 이어지는 대답인지 봅니다. 나머지는 다른 상황에서 쓰는 말입니다.')

    mistakes = {int(item['lecture_mistake_id'][-3:]): item for item in load('lecture-review-v1', 'mistakes.json')}
    for number in MISTAKES:
        item = mistakes[number]
        right = {'zh': item['correct_zh'], 'pinyin': tidy(item['correct_pinyin']), 'ko': item['correct_ko']}
        wrong = {'zh': item['wrong_zh'], 'pinyin': '', 'ko': '틀린 문장'}
        add('sentence', item['lecture_mistake_id'], number, speak=None, context=None, context_ko=None,
            text={'zh': '', 'pinyin': '', 'ko': item['correct_ko']}, options=[right, wrong], answer=right,
            explanation=item['reason'])

    used = {}
    for number, question in enumerate(item for item in questions if item['part'] in (4, 5, 6)):
        question_id = question['question_id']
        zh, pinyin, korean = full(question_id)
        found = []
        for rank, (pattern, blank, wrong, why) in enumerate(RULES):
            for index, sentence in enumerate(zh):
                if re.search(pattern, sentence) and 12 <= len(sentence) <= 60 and (index or not pattern.startswith('^')):
                    # Pairs first; then the kinds that have been used least.
                    found.append((0 if rank < 11 else 1, used.get(blank, 0), rank, index, blank, wrong, why))
        if not found:
            continue
        *_, index, blank, wrong, why = min(found)
        used[blank] = used.get(blank, 0) + 1
        sentence = zh[index]
        # The second half of a pair is blanked, the first half when it carries the choice.
        at = sentence.rfind(blank) if blank in ('而且', '然后', '所以') else sentence.find(blank)
        choices = [{'zh': word, 'pinyin': '', 'ko': USES[word][0], 'note': USES[word][1]} for word in [blank, *wrong]]
        del choices[0]['note']
        add('connective', question_id, number + 1, speak=speak(question_id),
            context=zh[index - 1] if index else None,
            context_ko=korean[index - 1] if index and korean else None,
            text={'zh': sentence[:at] + '＿＿' + sentence[at + len(blank):], 'pinyin': pinyin[index], 'ko': korean[index] if korean else KOREAN[sentence]},
            options=choices, answer=choices[0], explanation=why)

    for item in items:
        if item['item_id'] in MEANING:
            item['text']['ko'] = MEANING[item['item_id']]
            if item['kind'] == 'sentence':
                next(option for option in item['options'] if option['key'] == item['answer'])['ko'] = item['text']['ko']
        item['explanation'] = WHY.get(item['item_id'], item['explanation'])
    assert len({item['item_id'] for item in items}) == len(items)
    OUT.write_text(json.dumps(items, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    return items


if __name__ == '__main__':
    print(len(main()))
