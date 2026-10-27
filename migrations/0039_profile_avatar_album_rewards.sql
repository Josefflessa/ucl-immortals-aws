-- Keep only the 16 starter portraits. Existing accounts using retired portraits
-- fall back to Mark Evans; album-earned avatar keys are preserved for future use.
UPDATE profiles
SET avatar_key = 'mark-evans'
WHERE avatar_key NOT IN (
  'mark-evans', 'axel-blaze', 'jude-sharp', 'nathan-swift',
  'jack-wallside', 'kevin-dragonfly', 'tod-ironside', 'steve-grim',
  'maxwell-carson', 'tim-saunders', 'sam-kincaid', 'shawn-froste',
  'erik-eagle', 'bobby-shearer', 'celia-hills', 'joseph-king'
)
AND avatar_key NOT LIKE 'player:%'
AND avatar_key NOT LIKE 'crest:%';
