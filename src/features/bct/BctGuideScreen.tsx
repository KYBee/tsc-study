import { BCT_SECTIONS } from './bctContent'

const FORMAT_ROWS = [
  ['듣기 1부분', '20', '두 문장 대화를 듣고 답 고르기'],
  ['듣기 2부분', '15', '네 문장 대화를 듣고 답 고르기'],
  ['듣기 3부분', '15', '긴 글 5개를 듣고 여러 문제 풀기'],
  ['읽기 1부분', '20', '그림·표·글 자료를 읽고 답 고르기'],
  ['읽기 2부분', '10', '글 2개의 빈칸에 문장 넣기(보기 7개)'],
  ['읽기 3부분', '10', '자료 4개와 문장 5개 연결하기, 두 묶음'],
]

// Third-party copy of the 2027 schedule. The official Korean site could not be read automatically.
const SCHEDULE = [
  ['1월 10일', '~2026년 12월 31일', '2월 19일'],
  ['4월 11일', '3월 9일~4월 1일', '5월 17일'],
  ['6월 27일', '5월 25일~6월 17일', '7월 27일'],
  ['8월 7일', '7월 5일~7월 28일', '9월 7일'],
  ['11월 6일', '10월 4일~10월 27일', '12월 6일'],
]

const HABITS = [
  ['매일 네 문제', '‘오늘’에서 BCT 듣기 1개, 읽기 1개와 TSC 2개를 풉니다. 한 문제만 풀어도 그날 기록이 남습니다.'],
  ['틀린 문제는 다시', '틀리면 다음 날 같은 자리에 다시 나오고, 맞히면 일주일 뒤에 한 번 더 나옵니다.'],
  ['듣기는 따라 말하기까지', '답을 맞힌 뒤에도 ▶로 한 문장씩 따라 말하고, 대본을 가린 채 한 번 더 듣습니다.'],
  ['읽기는 근거 찾기', '답이 된 문장을 자료에서 짚어 봅니다. 모르는 단어는 뜻을 보기 전에 앞뒤로 짐작합니다.'],
  ['단어는 틈날 때', '새 단어 3개씩 배웁니다. 뜻 고르기, 듣고 고르기, 문장 빈칸 순서로 어려워집니다.'],
]

const PAPERS = [
  ['BCT(B) 공식 샘플 1 (정답 포함)', 'https://www.chinesetest.cn/userfiles/file/BCT/BCTB0001.pdf'],
  ['BCT(B) 공식 샘플 2 (정답 포함)', 'https://download.chinesetest.cn/newhsk-site/model/BCTB_yj.pdf'],
  ['BCT(B) 유형별 예문', 'https://www.lse.ac.uk/cibl/assets/documents/qualifications/BCT-B.pdf'],
  ['OpenExamPrep BCT(B) 연습 문제 (비공식, 영어 해설)', 'https://open-exam-prep.com/practice/bct-b'],
]

const SOURCES = [
  ['중국 고시센터: BCT(B) 소개', 'https://www.chinesetest.cn/BCT/B'],
  ['HSK한국사무국', 'https://www.hsk.or.kr/'],
  ['BCT(B) 개요(일본 BCT 사무국)', 'https://www.bct-jp.com/pdf/BCT-B/BCT-Bgaiyou.pdf'],
  ['2027년 일정·응시료·규정 정리(passcal)', 'https://passcal.kr/bct'],
]

export function BctGuideScreen() {
  return (
    <div className="page">
      <header className="hero hero--compact">
        <p className="eyebrow">시험 안내</p>
        <h1>BCT B형 듣기·읽기</h1>
        <p>BCT(商务汉语考试)는 직장과 비즈니스 상황의 중국어를 평가하는 시험입니다.</p>
      </header>

      <section className="card">
        <h2>시험 구성</h2>
        <ul className="bct-facts">
          <li>90문제, 약 100분(듣기 약 35분 + 답안 정리 5분 + 읽기 60분)</li>
          <li>1,000점 만점(듣기 500 + 읽기 500), 합격선은 없음</li>
          <li>듣기는 모두 한 번만 나오고, 시험지에는 질문 없이 보기만 있음</li>
        </ul>
        <div className="bct-table-wrap" tabIndex={0} role="region" aria-label="시험 구성 표">
          <table className="bct-table">
            <thead>
              <tr>
                <th scope="col">부분</th>
                <th scope="col">문제</th>
                <th scope="col">내용</th>
              </tr>
            </thead>
            <tbody>
              {FORMAT_ROWS.map(([part, count, detail]) => (
                <tr key={part}>
                  <th scope="row">{part}</th>
                  <td>{count}</td>
                  <td>{detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="source-context">
          쓰기까지 보는 B형은 시험 시간과 점수 체계가 다릅니다. 접수할 때 ‘B(L/R)’인지
          확인하세요.
        </p>
      </section>

      <section className="card">
        <h2>2027년 일정</h2>
        <p className="notice">
          외부 사이트에서 정리한 일정입니다. 접수 전에{' '}
          <a href="https://www.hsk.or.kr/" target="_blank" rel="noreferrer">
            HSK한국사무국
          </a>
          에서 꼭 확인하세요.
        </p>
        <div className="bct-table-wrap" tabIndex={0} role="region" aria-label="2027년 일정 표">
          <table className="bct-table">
            <thead>
              <tr>
                <th scope="col">시험일</th>
                <th scope="col">접수</th>
                <th scope="col">발표</th>
              </tr>
            </thead>
            <tbody>
              {SCHEDULE.map(([date, registration, result]) => (
                <tr key={date}>
                  <th scope="row">{date}</th>
                  <td>{registration}</td>
                  <td>{result}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>응시료: B(L/R) 46,200원(부가세 별도)</p>
      </section>

      <section className="card">
        <h2>부분별 푸는 법</h2>
        <dl className="bct-tips">
          {BCT_SECTIONS.map((section) => (
            <div key={section.id}>
              <dt>
                {section.name} <small>{section.format}</small>
              </dt>
              <dd>{section.tip}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="card">
        <h2>이 사이트로 공부하는 법</h2>
        <dl className="bct-tips">
          {HABITS.map(([name, detail]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{detail}</dd>
            </div>
          ))}
        </dl>
        <p className="source-context">
          푸는 법과 공부법은 시험 구성에 맞춰 이 사이트에서 정리한 것으로, 공식 안내가 아닙니다.
        </p>
      </section>

      <section className="card">
        <h2>실제 문제로 확인하기</h2>
        <p>한 달에 한 번쯤 공식 샘플을 풀어 실력을 확인해 보세요. 듣기 음원은 들어 있지 않습니다.</p>
        <ul className="bct-facts">
          {PAPERS.map(([label, url]) => (
            <li key={url}>
              <a href={url} target="_blank" rel="noreferrer">
                {label}
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2>시험 당일</h2>
        <ul className="bct-facts">
          <li>주민등록증, 운전면허증, 유효한 여권 중 하나 챙기기</li>
          <li>사원증과 대학생 학생증은 신분증으로 인정되지 않음</li>
          <li>읽기는 문제당 평균 90초, 막히면 표시하고 넘어가기</li>
        </ul>
      </section>

      <section className="card">
        <h2>출처</h2>
        <ul className="bct-facts">
          {SOURCES.map(([label, url]) => (
            <li key={url}>
              <a href={url} target="_blank" rel="noreferrer">
                {label}
              </a>
            </li>
          ))}
        </ul>
        <p className="source-context">2026년 12월 30일 확인</p>
      </section>
    </div>
  )
}
