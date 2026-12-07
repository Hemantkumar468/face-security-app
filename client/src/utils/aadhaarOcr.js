import Tesseract from 'tesseract.js';

const IGNORED_KEYWORDS = [
  'government',
  'india',
  'unique',
  'identification',
  'authority',
  'uidai',
  'aadhaar',
  'aadhar',
  'enrollment',
  'enrolment',
  'vid',
  'dob',
  'birth',
  'year',
  'male',
  'female',
  'transgender',
  'address',
  'mera',
  'pehchan',
  'download',
  'issue',
  'help',
  'www',
  'http',
];

/**
 * Parses raw OCR text from an Indian Aadhaar card into structured fields.
 */
export const parseAadhaarText = (rawText) => {
  const text = rawText || '';
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.replace(/[^a-zA-Z0-9\s/.\-:]/g, ' ').replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  // Extract 12-digit Aadhaar number (excluding 16-digit VID)
  const aadhaarMatch = text.match(/(?<!\d)(\d{4})\s?(\d{4})\s?(\d{4})(?!\d)/);
  const aadhaarNumber = aadhaarMatch
    ? `${aadhaarMatch[1]} ${aadhaarMatch[2]} ${aadhaarMatch[3]}`
    : '';

  // Extract DOB (DD/MM/YYYY or Year of Birth YYYY)
  const dobMatch =
    text.match(/(?:DOB|Date of Birth|D\.O\.B)[:\s/]*([0-9]{2}[/-][0-9]{2}[/-][0-9]{4})/i) ||
    text.match(/\b([0-9]{2}\/[0-9]{2}\/[0-9]{4})\b/) ||
    text.match(/(?:Year of Birth|YOB)[:\s]*([0-9]{4})/i);
  const dob = dobMatch ? dobMatch[1] : '';

  // Extract Gender
  const genderMatch = text.match(/\b(FEMALE|MALE|TRANSGENDER)\b/i);
  const gender = genderMatch
    ? genderMatch[1].charAt(0).toUpperCase() + genderMatch[1].slice(1).toLowerCase()
    : '';

  // Prefer lines before DOB when looking for the cardholder's name
  const dobLineIndex = lines.findIndex((line) => /dob|birth|\d{2}[/-]\d{2}[/-]\d{4}/i.test(line));
  const candidatePool = dobLineIndex > 0 ? lines.slice(0, dobLineIndex) : lines;

  const isRelationLine = (line) => /^(s\/o|d\/o|w\/o|c\/o|father|mother|husband|to)\b/i.test(line);

  const nameCandidates = candidatePool.filter((line) => {
    if (line.length < 3 || line.length > 50) return false;
    if (/\d/.test(line)) return false;
    if (isRelationLine(line)) return false;

    const lower = line.toLowerCase();
    if (IGNORED_KEYWORDS.some((kw) => lower.includes(kw))) return false;

    // Require mostly letters and spaces (at least 2 alphabetic chars)
    const alphaCount = (line.match(/[a-zA-Z]/g) || []).length;
    return alphaCount >= 3 && alphaCount / line.length >= 0.75;
  });

  // Pick the last clean line before DOB (on Aadhaar front, name sits right above DOB)
  const name = nameCandidates.length > 0 ? nameCandidates[nameCandidates.length - 1] : '';

  return {
    name,
    aadhaarNumber,
    dob,
    gender,
    rawText: text,
  };
};

/**
 * Runs Tesseract OCR on an uploaded Aadhaar card image File and returns parsed fields.
 */
export const extractAadhaarDetails = async (imageFile) => {
  const { data } = await Tesseract.recognize(imageFile, 'eng');
  return parseAadhaarText(data?.text || '');
};
