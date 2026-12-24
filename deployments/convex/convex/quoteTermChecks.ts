import {
  createAdvice,
  createIssue,
  type QuoteIssue,
  type QuoteTerms,
} from './quoteContract';
import { parseDecimal } from './quoteDecimal';
import {
  CHARGE_LABELS,
  INCOTERM_RULES,
  isChargeAllowed,
  isWaterTransport,
} from './quoteIncoterms';
import { parseMoment } from './quoteMoment';

const MAXIMUM_INSURANCE_RATE_PERCENT = 10;
const MAXIMUM_EXCHANGE_BUFFER_BASIS_POINTS = 2_000;

const isWholeNumberUpTo = (value: number, maximum: number) =>
  Number.isInteger(value) && value >= 0 && value <= maximum;

const checkHeader = (terms: QuoteTerms, now: number): QuoteIssue[] => {
  const issues: QuoteIssue[] = [];
  const validUntil = parseMoment(terms.validUntil);

  if (terms.namedPlace.trim() === '') {
    issues.push(
      createIssue(
        'MISSING_NAMED_PLACE',
        'namedPlace',
        `${terms.incoterm} has no meaning without a named port or place.`,
      ),
    );
  }
  if (terms.paymentTerms.trim() === '') {
    issues.push(
      createIssue(
        'MISSING_PAYMENT_TERMS',
        'paymentTerms',
        'State the payment terms.',
      ),
    );
  }
  if (!isWholeNumberUpTo(terms.leadTimeDays, 3_650)) {
    issues.push(
      createIssue(
        'INVALID_LEAD_TIME',
        'leadTimeDays',
        'Use whole days, zero or more.',
      ),
    );
  }
  if (validUntil === null) {
    issues.push(
      createIssue(
        'INVALID_VALIDITY',
        'validUntil',
        'Use a date and time with an offset, such as 2027-01-31T18:00:00+08:00.',
      ),
    );
  } else if (validUntil <= now) {
    issues.push(
      createIssue(
        'VALIDITY_PASSED',
        'validUntil',
        'The validity date has already passed.',
      ),
    );
  }

  return issues;
};

const checkTransport = (terms: QuoteTerms): QuoteIssue[] => {
  const rule = INCOTERM_RULES[terms.incoterm];

  if (rule.waterOnly && !isWaterTransport(terms.transportMode)) {
    return [
      createIssue(
        'WATER_ONLY_INCOTERM',
        'incoterm',
        `${terms.incoterm} applies only to sea and inland waterway transport.`,
        rule.containerAlternative,
      ),
    ];
  }

  if (
    terms.transportMode === 'seaContainer' &&
    rule.containerAlternative !== null
  ) {
    return [
      createAdvice(
        'CONTAINER_INCOTERM',
        'incoterm',
        `Containers are handed over at a terminal before loading, so ${rule.containerAlternative} fits better than ${terms.incoterm}. Many buyers still ask for ${terms.incoterm}.`,
        rule.containerAlternative,
      ),
    ];
  }

  return [];
};

const checkInsurance = (terms: QuoteTerms): QuoteIssue[] => {
  const { insurance } = INCOTERM_RULES[terms.incoterm];

  if (terms.insuranceRatePercent === null) {
    return insurance === null
      ? []
      : [
          createIssue(
            'MISSING_INSURANCE_RATE',
            'insuranceRatePercent',
            `The seller must insure the cargo under ${terms.incoterm}. Add the premium rate for Institute Cargo Clauses (${insurance === 'clausesA' ? 'A' : 'C'}).`,
          ),
        ];
  }

  if (insurance === null) {
    return [
      createIssue(
        'INSURANCE_NOT_INCLUDED',
        'insuranceRatePercent',
        `${terms.incoterm} does not include insurance in the price. Remove the rate, or quote CIF or CIP.`,
      ),
    ];
  }

  const rate = parseDecimal(terms.insuranceRatePercent);
  const maximum = parseDecimal(String(MAXIMUM_INSURANCE_RATE_PERCENT));

  return rate === null || maximum === null || rate === 0n || rate > maximum
    ? [
        createIssue(
          'INVALID_INSURANCE_RATE',
          'insuranceRatePercent',
          `Use a percentage above 0 and up to ${MAXIMUM_INSURANCE_RATE_PERCENT}, such as "0.3".`,
        ),
      ]
    : [];
};

const checkChargeValidity = (terms: QuoteTerms): QuoteIssue[] => {
  const quoteEnd = parseMoment(terms.validUntil);

  return terms.charges.flatMap((charge, index) => {
    if (charge.validUntil === null || quoteEnd === null) {
      return [];
    }

    const path = `charges.${index}.validUntil`;
    const chargeEnd = parseMoment(charge.validUntil);

    if (chargeEnd === null) {
      return [
        createIssue(
          'INVALID_VALIDITY',
          path,
          'Use a date and time with an offset.',
        ),
      ];
    }
    if (chargeEnd >= quoteEnd) {
      return [];
    }

    const create = terms.commitment === 'firm' ? createIssue : createAdvice;
    return [
      create(
        'CHARGE_EXPIRES_FIRST',
        path,
        `The price for ${CHARGE_LABELS[charge.kind]} expires before this quote does, so its cost is not fixed for the whole validity period.`,
        charge.validUntil,
      ),
    ];
  });
};

const checkCharges = (terms: QuoteTerms): QuoteIssue[] => {
  const kinds = new Set(terms.charges.map((charge) => charge.kind));
  const missing = INCOTERM_RULES[terms.incoterm].sellerPays
    .filter((kind) => !kinds.has(kind))
    .map((kind) =>
      createIssue(
        'MISSING_CHARGE',
        'charges',
        `The seller pays for ${CHARGE_LABELS[kind]} under ${terms.incoterm}. Add its cost, or "0" if it is already in the product price.`,
        kind,
      ),
    );
  const invalid = terms.charges.flatMap((charge, index) => {
    if (!isChargeAllowed(terms.incoterm, charge.kind)) {
      return [
        createIssue(
          'BUYER_PAYS_CHARGE',
          `charges.${index}`,
          `The buyer pays for ${CHARGE_LABELS[charge.kind]} under ${terms.incoterm}, so it must not be in this price.`,
        ),
      ];
    }

    return parseDecimal(charge.amount) === null
      ? [
          createIssue(
            'INVALID_NUMBER',
            `charges.${index}.amount`,
            'Use a decimal such as "350.00".',
          ),
        ]
      : [];
  });

  return [...missing, ...invalid, ...checkChargeValidity(terms)];
};

const checkRateEntries = (terms: QuoteTerms, now: number): QuoteIssue[] =>
  terms.exchangeRates.flatMap((entry, index) => {
    const issues: QuoteIssue[] = [];
    const path = `exchangeRates.${index}`;
    const asOf = parseMoment(entry.asOf);

    if ((parseDecimal(entry.rate) ?? 0n) === 0n) {
      issues.push(
        createIssue(
          'INVALID_NUMBER',
          `${path}.rate`,
          'Use a positive decimal such as "0.1389".',
        ),
      );
    }
    if (asOf === null || asOf > now) {
      issues.push(
        createIssue(
          'INVALID_RATE_TIME',
          `${path}.asOf`,
          'State when the rate was read, with an offset and not in the future.',
        ),
      );
    }
    if (entry.source.trim() === '') {
      issues.push(
        createIssue(
          'MISSING_RATE_SOURCE',
          `${path}.source`,
          'Name where the rate came from.',
        ),
      );
    }

    return issues;
  });

const checkExchangeRates = (terms: QuoteTerms, now: number): QuoteIssue[] => {
  const used = new Set(
    [
      ...terms.lines.map((line) => line.priceCurrency),
      ...terms.charges.map((charge) => charge.currency),
    ].filter((currency) => currency !== terms.currency),
  );
  const listed = terms.exchangeRates.map((entry) => entry.currency);
  const missing = [...used]
    .filter((currency) => !listed.includes(currency))
    .map((currency) =>
      createIssue(
        'MISSING_EXCHANGE_RATE',
        'exchangeRates',
        `Add the ${currency} to ${terms.currency} rate used for this quote.`,
        currency,
      ),
    );
  const issues = [...missing, ...checkRateEntries(terms, now)];

  if (new Set([...listed, terms.currency]).size !== listed.length + 1) {
    issues.push(
      createIssue(
        'AMBIGUOUS_EXCHANGE_RATE',
        'exchangeRates',
        'List each foreign currency once, and leave out the quote currency.',
      ),
    );
  }
  if (
    !isWholeNumberUpTo(
      terms.exchangeBufferBasisPoints,
      MAXIMUM_EXCHANGE_BUFFER_BASIS_POINTS,
    )
  ) {
    issues.push(
      createIssue(
        'INVALID_EXCHANGE_BUFFER',
        'exchangeBufferBasisPoints',
        `Use whole basis points from 0 to ${MAXIMUM_EXCHANGE_BUFFER_BASIS_POINTS}.`,
      ),
    );
  }
  if (
    used.size > 0 &&
    terms.commitment === 'firm' &&
    terms.exchangeBufferBasisPoints === 0
  ) {
    issues.push(
      createAdvice(
        'EXCHANGE_RATE_UNPROTECTED',
        'exchangeBufferBasisPoints',
        'This firm price has foreign-currency costs and no buffer, so any rate move comes out of margin.',
      ),
    );
  }

  return issues;
};

export const checkTerms = (terms: QuoteTerms, now: number): QuoteIssue[] => [
  ...checkHeader(terms, now),
  ...checkTransport(terms),
  ...checkInsurance(terms),
  ...checkCharges(terms),
  ...checkExchangeRates(terms, now),
];
