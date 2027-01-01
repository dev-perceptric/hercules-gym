export const dashboard = {
  insight: {
    deloadTitle: '回復のために負荷を見直す時期かもしれません',
    stalledTitle: '{count, plural, other {#種目}}の記録が停滞しています',
    stalledDetail:
      '{count, plural, other {{names}の記録が最近伸びていません。推移を確認し、重量や回数の見直しにお役立てください。}}',
    prTitle: '自己記録を更新',
    prWeightDetail: '前回のセッションで{name}の最高重量を更新しました。',
    prOneRmDetail: '前回のセッションで{name}の推定1RMの最高記録を更新しました。',
    consistentTitle: '継続してトレーニングしています',
    consistentDetail: '今週は{count, plural, other {#日}}トレーニングしました。',
    deloadStalledReason: '{count, plural, other {#種目}}で停滞しています：{names}',
    deloadReadinessReason:
      '直近{checkins, plural, other {#回}}のコンディションの平均は{average}/5です。',
  },
};
