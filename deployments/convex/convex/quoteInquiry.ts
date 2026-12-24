import { v, type Infer } from 'convex/values';

import { normalizeText } from './quoteText';

export const INQUIRY_FIELDS = [
  'product',
  'quantity',
  'incoterm',
  'namedPlace',
  'currency',
  'transportMode',
  'neededBy',
  'targetPrice',
  'packaging',
  'certificates',
] as const;

type InquiryField = (typeof INQUIRY_FIELDS)[number];

export const inquiryFactValidator = v.object({
  field: v.union(...INQUIRY_FIELDS.map((field) => v.literal(field))),
  value: v.string(),
  // The buyer's exact words, or null when a colleague learned it elsewhere.
  excerpt: v.union(v.string(), v.null()),
});

export type InquiryFact = Infer<typeof inquiryFactValidator>;

const QUESTIONS: { field: InquiryField; question: string }[] = [
  {
    field: 'product',
    question: 'Which product and specification do you need?',
  },
  { field: 'quantity', question: 'What quantity should we quote for?' },
  {
    field: 'incoterm',
    question: 'Which delivery term do you prefer, for example FCA, CIP or DAP?',
  },
  {
    field: 'namedPlace',
    question: 'Which port or delivery address should the price include?',
  },
  { field: 'currency', question: 'Which currency should we quote in?' },
  { field: 'neededBy', question: 'When do you need the goods?' },
];

// Refuses a fact whose quotation is absent from the message, which is how an
// invented detail from an AI reader shows up.
export const findUnsupportedFacts = (message: string, facts: InquiryFact[]) => {
  const normalizedMessage = normalizeText(message);

  return facts.filter((fact) => {
    if (fact.value.trim() === '') {
      return true;
    }
    if (fact.excerpt === null) {
      return false;
    }

    const excerpt = normalizeText(fact.excerpt);
    return excerpt === '' || !normalizedMessage.includes(excerpt);
  });
};

export const questionsForBuyer = (facts: InquiryFact[]) =>
  QUESTIONS.filter(({ field }) => !facts.some((fact) => fact.field === field));
