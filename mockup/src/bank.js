// What the game can teach, in teaching order. Data only. learner.js decides what comes next.
// Each word lists the letters that share a truck, so sh is one truck. In "a_e" words the
// last truck is the silent e.
const bank = {
  reading: [
    {
      // Hear a word and choose the letter it starts with. No blending yet.
      id: 'first', label: 'Hear the first sound in a word', turns: ['first'],
      words: 'sun map fan run net bus dog pig cat hat log web'.split(' '),
    },
    {
      id: 'short-a', label: 'Read short a words, such as cat', turns: ['picture', 'build'],
      words: 'map van fan cat hat bat pan bag'.split(' '),
    },
    {
      id: 'short-io', label: 'Read short i and o words, such as pig and dog', turns: ['picture', 'build'],
      words: 'pin fin pig lid log mop dog pot fox box'.split(' '),
    },
    {
      id: 'short-ue', label: 'Read short u and e words, such as sun and bed', turns: ['picture', 'build'],
      words: 'sun run nut rug bug cup bus net hen pen bed web jet'.split(' '),
    },
    {
      id: 'pairs', label: 'Read two letters with one sound, such as ship and duck', turns: ['picture', 'build'],
      words: 'ship shell fish dish chick duck sock lock moth ring'.split(' '),
    },
    {
      id: 'blends', label: 'Read words with sounds side by side, such as frog', turns: ['picture', 'build'],
      words: 'nest tent lamp hand flag frog sled drum crab plug'.split(' '),
    },
    {
      id: 'silent-e', label: 'Read words with a silent e, such as cake', turns: ['picture', 'build'],
      words: 'cake cone bike kite rope cube bone rose'.split(' '),
    },
    {
      id: 'teams', label: 'Read vowel teams, such as rain and boat', turns: ['picture', 'build'],
      words: 'rain moon boat tree leaf seal snail train'.split(' '),
    },
  ],
  math: [
    // kind says what happens in the story. max is the largest total. after names the steps it builds on,
    // so a player who finds taking away hard can still go on with adding.
    { id: 'count-5', label: 'Count up to 5', kind: 'count', min: 2, max: 5 },
    { id: 'count-10', label: 'Count up to 10', kind: 'count', min: 5, max: 10, after: ['count-5'] },
    { id: 'add-5', label: 'Add within 5', kind: 'add', min: 2, max: 5, after: ['count-5'] },
    { id: 'take-5', label: 'Take away within 5', kind: 'take', min: 2, max: 5, after: ['add-5'] },
    { id: 'add-10', label: 'Add within 10', kind: 'add', min: 6, max: 10, after: ['add-5', 'count-10'] },
    { id: 'take-10', label: 'Take away within 10', kind: 'take', min: 6, max: 10, after: ['take-5', 'count-10'] },
    { id: 'make-10', label: 'Find how many more make 10', kind: 'ten', min: 10, max: 10, after: ['add-10'] },
    { id: 'teens', label: 'Build 11 to 19 from ten and some more', kind: 'teen', min: 11, max: 19, after: ['count-10'] },
    { id: 'add-20', label: 'Add within 20', kind: 'add', min: 11, max: 20, after: ['add-10', 'teens'] },
    { id: 'take-20', label: 'Take away within 20', kind: 'take', min: 11, max: 20, after: ['take-10', 'teens'] },
  ],
};
// Spellings that stay together on one truck. Every other letter gets its own.
const pairs = ['sh', 'ch', 'th', 'ck', 'll', 'ng', 'ai', 'oo', 'oa', 'ee', 'ea'];
function spelling(word) {
  const parts = [];
  for (let i = 0; i < word.length; i++) {
    const two = word.slice(i, i + 2);
    parts.push(pairs.includes(two) ? two : word[i]);
    if (two.length === 2 && pairs.includes(two)) i++;
  }
  return parts;
}
// Pictures a player could fairly mix up. Never offer two from one group on the same turn.
const alike = [
  'lid pot pan dish'.split(' '),
  'hen chick duck'.split(' '),
  'map rug'.split(' '),
  'web bug moth'.split(' '),
  'web net'.split(' '),
  'cat fox'.split(' '),
  'dog fox'.split(' '),
  'ship boat'.split(' '),
  'bus van'.split(' '),
  'cup pot'.split(' '),
  'fin fish seal'.split(' '),
  'log tree leaf nut'.split(' '),
  'box cube'.split(' '),
  'hat lid'.split(' '),
  'bag box'.split(' '),
  'pin pen'.split(' '),
];
