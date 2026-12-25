export const timePerQuestions = (quantTimequestions, quantQuestions, fixedTotalSeconds = null) => {
  const totalSeconds = fixedTotalSeconds ?? (quantTimequestions * quantQuestions);

  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return { hours, minutes, seconds };
};

