import { dashboard as english } from '../en/dashboard';
import type { MessageShape } from '@/i18n/message-types';

export const dashboard = {
  insight: {
    deloadTitle: '可能需要安排恢复',
    stalledTitle: '{count, plural, other {有 # 个动作的训练表现停滞}}',
    stalledDetail:
      '{count, plural, =1 {{names} 近期没有明显进步。可以尝试小幅调整重量、次数或动作技术。} other {{names} 近期没有明显进步。请查看训练进度页面，了解可以调整的方面。}}',
    prTitle: '刷新个人纪录',
    prWeightDetail: '你在上次训练中刷新了 {name} 的单组最大重量纪录，继续保持！',
    prOneRmDetail: '你在上次训练中刷新了 {name} 的估算 1RM 纪录，继续保持！',
    consistentTitle: '训练规律保持得不错',
    consistentDetail: '本周已训练 {count, plural, other {# 天}}，继续保持！',
    deloadStalledReason: '{count, plural, other {有 # 个动作的训练表现停滞：{names}。}}',
    deloadReadinessReason:
      '最近 {checkins, plural, other {# 次状态评估}}的平均状态评分为 {average}/5。',
  },
} satisfies MessageShape<typeof english>;
