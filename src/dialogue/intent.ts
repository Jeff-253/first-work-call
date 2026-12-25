// Small multinomial Naive Bayes model. Train once from fictional examples.
// The model can suggest a conversation route, never a shift or consent.
const training = {
  reschedule: [
    "I need to reschedule my shift", "Can someone cover my shift",
    "I have a scheduling conflict", "I need different working hours",
    "My shift clashes with school", "Can I trade shifts with someone",
    "Could I work a different shift", "I need coverage for my shift",
  ],
  repeat: [
    "Could you repeat the hours", "Say that again please",
    "I missed the times", "Please repeat the offer", "Read that back",
    "Could you say the hours again", "Can you repeat that slowly",
    "I missed what you said",
  ],
  coach: [
    "How do I phrase this politely", "Help me find the words",
    "What should I say", "How can I ask in English",
    "Could you give me an example sentence", "Teach me a polite way to ask",
    "I need help with my English", "How do I word this request",
  ],
  other: [
    "Good morning", "I want to order coffee", "What time is it",
    "Hi there", "Where is the store", "I need my pay check",
    "Is the cafe open", "Thank you very much",
  ],
};
const stop = new Set("a an i my you me can could to the this that with in it is do please".split(" "));
function terms(text: string) {
  return (text.toLowerCase().match(/[a-z]+/g) ?? []).filter(w => !stop.has(w));
}
const vocabulary = new Set<string>();
const classes = Object.entries(training).map(([label, examples]) => {
  const words = terms(examples.join(" "));
  const counts = new Map<string, number>();
  for (const word of words) {
    vocabulary.add(word);
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  return { label, counts, total: words.length };
});

export function predictIntent(text: string): string {
  const words = [...new Set(terms(text).filter(w => vocabulary.has(w)))];
  if (words.length < 2) return "other";
  const ranked = classes.map(({ label, counts, total }) => ({
    label,
    score: words.reduce((s, w) =>
      s + Math.log(((counts.get(w) ?? 0) + 1) / (total + vocabulary.size)), 0),
  })).sort((a, b) => b.score - a.score);
  return ranked[0].score - ranked[1].score >= Math.log(2) ? ranked[0].label : "other";
}
