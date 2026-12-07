export const ON_TIME_MESSAGES: readonly string[] = [
  'Hora de treinar! Bora lá 💪',
  'Vamos praticar seus hábitos? 🌱',
  'É agora! Cada treino conta.',
  'Seu compromisso com você começa agora.',
  'Pequenos passos, grandes resultados. Bora!',
  'Seu eu do futuro agradece. Vamos nessa! 🚀',
  'Mais um dia, mais um passo. Partiu?',
  'Constância vence motivação. Bora começar!',
  'Hora de mexer o corpo! 🔥',
  'Você planejou, agora é só fazer. Vai! ✅',
];

export const ADVANCE_MESSAGES: readonly string[] = [
  'Já vai se preparando! 👟',
  'Separe o que precisa e bora!',
  'Hora de ir se aquecendo. 🔥',
  'Prepare-se, está chegando a hora.',
  'Que tal já ir se organizando?',
  'Falta pouco. Você consegue! 💪',
];

export function pickMessage(list: readonly string[], key: string): string {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return list[h % list.length];
}
