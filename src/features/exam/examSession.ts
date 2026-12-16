export type ExamPhase =
  | 'idle'
  | 'preparing'
  | 'playing_question'
  | 'answering'
  | 'finished'

export interface ExamConfig {
  preparationSeconds: number
  answerSeconds: number
  firstPhase: 'preparing' | 'playing_question'
  afterPreparationPhase: 'playing_question' | 'answering'
  afterQuestionPhase: 'preparing' | 'answering'
}

export const PART2_EXAM_CONFIG: ExamConfig = {
  preparationSeconds: 3,
  answerSeconds: 6,
  firstPhase: 'preparing',
  afterPreparationPhase: 'playing_question',
  afterQuestionPhase: 'answering',
}

export const PART3_EXAM_CONFIG: ExamConfig = {
  preparationSeconds: 2,
  answerSeconds: 15,
  firstPhase: 'playing_question',
  afterPreparationPhase: 'answering',
  afterQuestionPhase: 'preparing',
}

// Text parts: the question is played first. Part 1 has no preparation time.
export const PART1_EXAM_CONFIG: ExamConfig = {
  preparationSeconds: 0,
  answerSeconds: 10,
  firstPhase: 'playing_question',
  afterPreparationPhase: 'answering',
  afterQuestionPhase: 'answering',
}

const questionThenPrepare = (
  preparationSeconds: number,
  answerSeconds: number,
): ExamConfig => ({
  preparationSeconds,
  answerSeconds,
  firstPhase: 'playing_question',
  afterPreparationPhase: 'answering',
  afterQuestionPhase: 'preparing',
})

export const PART4_EXAM_CONFIG = questionThenPrepare(15, 25)
export const PART5_EXAM_CONFIG = questionThenPrepare(30, 50)
export const PART6_EXAM_CONFIG = questionThenPrepare(30, 40)

// Part 7 has no spoken question: look at the four pictures, then tell the story.
export const PART7_EXAM_CONFIG: ExamConfig = {
  preparationSeconds: 30,
  answerSeconds: 90,
  firstPhase: 'preparing',
  afterPreparationPhase: 'answering',
  afterQuestionPhase: 'answering',
}

export type TextExamPart = 1 | 3 | 4 | 5 | 6

export interface TextExamPartSetting {
  config: ExamConfig
  // Parts 4-6 keep the Chinese question on screen while the timer runs.
  showsQuestionText: boolean
  description: string
}

export const TEXT_EXAM_PART_SETTINGS: Record<TextExamPart, TextExamPartSetting> = {
  1: {
    config: PART1_EXAM_CONFIG,
    showsQuestionText: false,
    description: '질문 음성을 듣고 준비 시간 없이 10초 동안 답합니다.',
  },
  3: {
    config: PART3_EXAM_CONFIG,
    showsQuestionText: false,
    description: '질문 음성을 듣고 준비 2초 뒤 15초 동안 답합니다.',
  },
  4: {
    config: PART4_EXAM_CONFIG,
    showsQuestionText: true,
    description: '질문을 듣고 준비 15초 뒤 25초 동안 답합니다.',
  },
  5: {
    config: PART5_EXAM_CONFIG,
    showsQuestionText: true,
    description: '질문을 듣고 준비 30초 뒤 50초 동안 답합니다.',
  },
  6: {
    config: PART6_EXAM_CONFIG,
    showsQuestionText: true,
    description: '상황을 듣고 준비 30초 뒤 40초 동안 답합니다.',
  },
}

export const isTextExamPart = (part: number): part is TextExamPart =>
  part === 1 || part === 3 || part === 4 || part === 5 || part === 6

// Long Part 5 and 6 questions need more than the default playback window.
export const speechWatchdogMsFor = (questionText: string) =>
  Math.max(8_000, 3_000 + questionText.length * 400)

export interface ExamState {
  phase: ExamPhase
  remainingSeconds: number
  config?: ExamConfig
  sessionNumber: number
}

export type ExamEvent =
  | { type: 'START'; config: ExamConfig }
  | { type: 'TICK' }
  | { type: 'QUESTION_FINISHED' }
  | { type: 'RESET' }

export const createExamState = (): ExamState => ({
  phase: 'idle',
  remainingSeconds: 0,
  sessionNumber: 0,
})

const startAnswering = (state: ExamState): ExamState => ({
  ...state,
  phase: 'answering',
  remainingSeconds: state.config?.answerSeconds ?? 0,
})

export function examReducer(state: ExamState, event: ExamEvent): ExamState {
  if (event.type === 'RESET') {
    return createExamState()
  }

  if (event.type === 'START') {
    return {
      phase: event.config.firstPhase,
      remainingSeconds:
        event.config.firstPhase === 'preparing'
          ? event.config.preparationSeconds
          : 0,
      config: event.config,
      sessionNumber: state.sessionNumber + 1,
    }
  }

  if (!state.config) {
    return state
  }

  if (event.type === 'QUESTION_FINISHED') {
    if (state.phase !== 'playing_question') return state
    return state.config.afterQuestionPhase === 'preparing'
      ? {
          ...state,
          phase: 'preparing',
          remainingSeconds: state.config.preparationSeconds,
        }
      : startAnswering(state)
  }

  if (event.type !== 'TICK') return state
  if (state.phase !== 'preparing' && state.phase !== 'answering') {
    return state
  }
  if (state.remainingSeconds > 1) {
    return { ...state, remainingSeconds: state.remainingSeconds - 1 }
  }
  if (state.phase === 'answering') {
    return { ...state, phase: 'finished', remainingSeconds: 0 }
  }
  return state.config.afterPreparationPhase === 'playing_question'
    ? { ...state, phase: 'playing_question', remainingSeconds: 0 }
    : startAnswering(state)
}
