import { describe, expect, it } from 'vitest'

import { sentences, splitLabel, widgetText } from './readable'

const AD =
  '招聘职位：销售。工作城市：首尔。要求：本科以上学历；25-35岁之间；至少有两年以上工作经验；具有良好的沟通能力。'

describe('readable text', () => {
  it('puts each condition of a long text on its own line without losing any', () => {
    expect(sentences(AD)).toHaveLength(6)
    expect(sentences(AD).join('')).toBe(AD)
  })

  it('leaves short texts alone', () => {
    expect(sentences('你好。我是金代理。')).toEqual(['你好。我是金代理。'])
    expect(widgetText('时间：九点。')).toBe('时间：九点。')
  })

  it('does not cut a sentence at a quoted question', () => {
    const text = '很多顾客走进商店以后都会先问“这个多少钱？”然后再看质量，所以店员应该先准备好价格表。我们明天开始。'
    expect(sentences(text)).toHaveLength(2)
  })

  it('splits Korean but not numbers', () => {
    const text = '올해 매출은 3.5 퍼센트 늘었습니다. 하지만 비용도 함께 늘어서 이익은 그대로입니다. 내년에는 줄일 계획입니다.'
    expect(sentences(text)).toHaveLength(3)
  })

  it('marks labels', () => {
    expect(splitLabel('工作城市：首尔。')).toEqual(['工作城市：', '首尔。'])
    expect(splitLabel('一家软件公司做过一个有趣的实验：他们')[0]).toBe('')
    expect(splitLabel('[1]：您好')[0]).toBe('')
    expect(widgetText(AD)).toContain('\n\n**工作城市：**首尔。\n\n')
  })
})
