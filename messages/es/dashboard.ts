import { dashboard as english } from '../en/dashboard';
import type { MessageShape } from '@/i18n/message-types';

export const dashboard = {
  insight: {
    deloadTitle: 'Puede que necesites recuperarte',
    stalledTitle:
      '{count, plural, one {Un ejercicio se ha estancado} other {# ejercicios se han estancado}}',
    stalledDetail:
      '{count, plural, one {{names} no ha progresado últimamente. Un pequeño cambio de carga, repeticiones o técnica puede volver a ponerlo en marcha.} other {{names} no han progresado últimamente. Revisa la página de progreso para ver qué ajustar.}}',
    prTitle: 'Nuevo récord personal',
    prWeightDetail: 'En tu última sesión hiciste tu serie más pesada en {name}. ¡Buen trabajo!',
    prOneRmDetail: 'En tu última sesión lograste tu mejor 1RM estimado en {name}. ¡Buen trabajo!',
    consistentTitle: 'Estás entrenando con constancia',
    consistentDetail:
      'Has entrenado {count, plural, one {# día} other {# días}} esta semana. Sigue así.',
    deloadStalledReason:
      '{count, plural, one {# ejercicio se ha estancado: {names}.} other {# ejercicios se han estancado: {names}.}}',
    deloadReadinessReason:
      'Tu nivel de preparación ha promediado {average}/5 en tus {checkins, plural, one {último # registro} other {últimos # registros}}.',
  },
} satisfies MessageShape<typeof english>;
