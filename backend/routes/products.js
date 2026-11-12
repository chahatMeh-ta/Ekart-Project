import express from 'express';

const router = express.Router();

const getFivePercentDiscount = (price) => ({
  oldPrice: Math.round(price / 0.95),
  discount: 5,
});

const createWomenProduct = ({
  id,
  name,
  type,
  price,
  image,
  color,
  fabric,
  style,
  pattern,
  occasion,
  description,
  features,
  tags,
}) => ({
  id,
  name,
  category: 'Women',
  type,
  price,
  ...getFivePercentDiscount(price),
  image,
  color,
  fabric,
  sizes: type.toLowerCase().includes('jeans')
    ? ['26', '28', '30', '32', '36']
    : type.toLowerCase().includes('saree')
      ? ['Free Size']
      : ['XS', 'S', 'M', 'L', 'XL'],
  style,
  pattern,
  occasion,
  description,
  features,
  tags: [...new Set([...tags, 'women'])],
});

const products = [
  createWomenProduct({
    id: 1,
    name: 'Red Embroidered Straight Kurta',
    type: 'Kurta',
    price: 1799,
    image: '/images/kurti1.jpeg',
    color: 'Deep red',
    fabric: 'Silk Blend',
    style: 'Straight kurta with decorated neckline and long sleeves',
    pattern: 'Small embroidered motifs with detailed neckline and hem borders',
    occasion: 'Festive and occasion wear',
    description: 'A deep-red ethnic kurta featuring embroidery around the neckline, scattered motifs and decorative sleeve and hem borders.',
    features: ['Embroidered neckline', 'Scattered decorative motifs', 'Long sleeves', 'Finished border details'],
    tags: ['kurti', 'kurta', 'suit', 'red', 'embroidered', 'ethnic', 'festive'],
  }),
  createWomenProduct({
    id: 2,
    name: 'Ivory Saree with Wine Embroidered Blouse',
    type: 'Saree',
    price: 3499,
    image: '/images/sare1.jpeg',
    color: 'Ivory, wine and gold',
    fabric: 'Chiffon',
    style: 'Saree-style set with a contrasting blouse piece',
    pattern: 'Gold-tone floral embroidery and an ornate border',
    occasion: 'Wedding and festive wear',
    description: 'An ivory saree-style set with a detailed gold-tone border and a contrasting wine-colored embroidered blouse piece.',
    features: ['Ivory base', 'Wine-colored blouse piece', 'Gold-tone embroidered border', 'Coordinated festive look'],
    tags: ['saree', 'sari', 'ivory', 'white', 'wine', 'maroon', 'gold', 'embroidered', 'ethnic', 'wedding', 'festive'],
  }),
  createWomenProduct({
    id: 3,
    name: 'White Floral-Embroidered Jeans for Women',
    type: 'Jeans',
    price: 1499,
    image: '/images/jeansW1.jpeg',
    color: 'White with pink and green accents',
    fabric: 'Printed Denim',
    style: 'Five-pocket jeans with a straight-leg appearance',
    pattern: 'Small scattered floral embroidery',
    occasion: 'Casual wear',
    description: 'White jeans decorated with small pink floral motifs and green leaves, styled with a classic five-pocket design.',
    features: ['White base', 'Pink and green floral details', 'Classic waistband and pockets'],
    tags: ['jeans', 'white', 'floral', 'embroidered', 'denim', 'pants', 'casual'],
  }),
  createWomenProduct({
    id: 4,
    name: 'Pale Yellow Wrap Blouse',
    type: 'Top',
    price: 800,
    image: '/images/top1.jpeg',
    color: 'Pale yellow',
    fabric: 'Rayon',
    style: 'Short-sleeve collared wrap top with a side tie',
    pattern: 'Solid color',
    occasion: 'Casual and day wear',
    description: 'A pale-yellow wrap-style blouse with a collar, short sleeves and a side tie detail.',
    features: ['Wrap-front look', 'Side tie detail', 'Collared neckline', 'Short sleeves'],
    tags: ['top', 'yellow', 'wrap', 'blouse', 'collared', 'casual'],
  }),
  {
    id: 5,
    name: 'Men Polo Shirt',
    category: 'Men',
    type: 'Polo Shirt',
    price: 1199,
    ...getFivePercentDiscount(1199),
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    image:
      'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=800&q=80',
    tags: ['shirt', 'men', 'fashion', 'casual'],
  },
  {
    id: 6,
    name: 'Vitamin C Serum',
    category: 'Beauty',
    price: 899,
    ...getFivePercentDiscount(899),
    image:
      'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=800&q=80',
    tags: ['serum', 'beauty', 'skincare'],
  },
  {
    id: 7,
    name: 'Lantern Lamp',
    category: 'Home',
    price: 1799,
    ...getFivePercentDiscount(1799),
    image:
      'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=800&q=80',
    tags: ['lamp', 'home', 'decor'],
  },
  {
    id: 8,
    name: 'Bluetooth Speaker',
    category: 'Electronics',
    price: 2499,
    ...getFivePercentDiscount(2499),
    image:
      'https://images.unsplash.com/photo-1518444065439-e933c06ce9cd?auto=format&fit=crop&w=800&q=80',
    tags: ['speaker', 'electronics', 'audio'],
  },
  createWomenProduct({
    id: 9,
    name: 'Cream Heart-Detail Jeans for Women',
    type: 'Jeans',
    price: 1599,
    image: '/images/jeansW2.jpeg',
    color: 'Cream with dusty-pink accents',
    fabric: 'Cotton Blend',
    style: 'Jeans with a decorative waistband and hem',
    pattern: 'Heart motifs with gingham accents',
    occasion: 'Casual wear',
    description: 'Cream-colored jeans with heart details, lace-like trim and dusty-pink checked accents.',
    features: ['Cream base', 'Heart details', 'Pink checked accents', 'Decorative trim'],
    tags: ['jeans', 'cream', 'ivory', 'white', 'pink', 'heart', 'gingham', 'denim', 'casual'],
  }),
  createWomenProduct({
    id: 10,
    name: 'Lavender Floral-Detail Jeans for Women',
    type: 'Jeans',
    price: 1299,
    image: '/images/jeansW3.jpeg',
    color: 'Lavender',
    fabric: 'Denim',
    style: 'Classic five-pocket jeans',
    pattern: 'Tiny multicolor floral embellishments',
    occasion: 'Casual wear',
    description: 'Pastel-lavender jeans with small colorful floral details across the fabric.',
    features: ['Pastel lavender shade', 'Small floral embellishments', 'Classic waistband and pockets'],
    tags: ['jeans', 'lavender', 'lilac', 'purple', 'floral', 'denim', 'casual'],
  }),
  createWomenProduct({
    id: 11,
    name: 'Blue Floral-Embroidered Jeans for Women',
    type: 'Jeans',
    price: 1799,
    image: '/images/jeansW4.jpeg',
    color: 'Medium blue',
    fabric: 'Denim',
    style: 'Straight-leg appearance with a classic five-pocket design',
    pattern: 'Small multicolor floral embroidery',
    occasion: 'Casual wear',
    description: 'Medium-blue jeans with tiny multicolor embroidered flowers scattered across the legs.',
    features: ['Blue denim look', 'Multicolor floral embroidery', 'Classic five-pocket design'],
    tags: ['jeans', 'blue', 'floral', 'embroidered', 'denim', 'pants', 'casual'],
  }),
  createWomenProduct({
    id: 12,
    name: 'Light Blue Eyelet-Hem Jeans for Women',
    type: 'Jeans',
    price: 1899,
    image: '/images/jeansW6.jpeg',
    color: 'Light blue',
    fabric: 'Denim',
    style: 'Jeans with a decorative scalloped hem',
    pattern: 'Floral eyelet-style cutwork at the hem',
    occasion: 'Casual and weekend wear',
    description: 'Light-blue jeans finished with floral eyelet-style cutwork and a scalloped hem.',
    features: ['Light-blue wash', 'Floral eyelet-style hem', 'Scalloped edge detail'],
    tags: ['jeans', 'light blue', 'blue', 'eyelet', 'embroidered', 'denim', 'casual'],
  }),
  createWomenProduct({
    id: 13,
    name: 'Pink Striped Draped Top',
    type: 'Top',
    price: 899,
    image: '/images/kurti2.jpeg',
    color: 'Pink',
    fabric: 'Georgette',
    style: 'Asymmetric draped top with a statement sleeve',
    pattern: 'Horizontal tie-dye-style stripes',
    occasion: 'Party and occasion wear',
    description: 'A pink draped top with horizontal light stripes and embellished edging.',
    features: ['Asymmetric neckline', 'Draped sleeve detail', 'Pink striped pattern', 'Decorative edging'],
    tags: ['top', 'pink', 'striped', 'tie dye', 'draped', 'party', 'kurti'],
  }),
  createWomenProduct({
    id: 14,
    name: 'Dusty Rose Embroidered Tunic',
    type: 'Kurti',
    price: 1099,
    image: '/images/kurti3.jpeg',
    color: 'Dusty rose pink',
    fabric: 'Chanderi',
    style: 'Long-sleeve tunic with a round neckline and button placket',
    pattern: 'Tone-on-tone floral embroidery',
    occasion: 'Festive and occasion wear',
    description: 'A dusty-rose tunic with floral embroidery across the front and a buttoned neckline.',
    features: ['Round neckline', 'Button placket', 'Floral front embroidery', 'Long sleeves'],
    tags: ['kurti', 'tunic', 'pink', 'rose', 'floral', 'embroidered', 'ethnic'],
  }),
  createWomenProduct({
    id: 15,
    name: 'Magenta Floral-Embroidered Kurta',
    type: 'Kurta',
    price: 1599,
    image: '/images/kurti4.jpeg',
    color: 'Magenta',
    fabric: 'Georgette',
    style: 'Long-sleeve kurta with an embroidered neckline',
    pattern: 'Small gold-tone floral motifs',
    occasion: 'Festive and celebration wear',
    description: 'A rich magenta kurta with gold-tone floral motifs and detailed embroidery around the neckline.',
    features: ['Magenta shade', 'Embroidered neckline', 'Scattered floral motifs', 'Long sleeves'],
    tags: ['kurti', 'kurta', 'magenta', 'pink', 'floral', 'gold', 'embroidered', 'festive'],
  }),
  createWomenProduct({
    id: 16,
    name: 'Wine Red Lattice-Embellished Kurta',
    type: 'Kurta',
    price: 1999,
    image: '/images/kurti5.jpeg',
    color: 'Wine red with brighter red sleeves',
    fabric: 'Banarasi Silk',
    style: 'Embellished ethnic kurta with contrast sleeves',
    pattern: 'Geometric lattice pattern with decorative accents',
    occasion: 'Festive and party wear',
    description: 'A wine-red kurta with a geometric lattice design, decorative sparkle and contrasting red sleeves.',
    features: ['Geometric lattice work', 'Decorative embellishments', 'Contrast sleeves', 'Border trim'],
    tags: ['kurti', 'kurta', 'suit', 'wine', 'maroon', 'red', 'lattice', 'embroidered', 'festive'],
  }),
  createWomenProduct({
    id: 17,
    name: 'Rust Floral-Embroidered Tunic',
    type: 'Tunic',
    price: 1499,
    image: '/images/kurti6.jpeg',
    color: 'Rust orange',
    fabric: 'Rayon',
    style: 'V-neck tunic with long sleeves',
    pattern: 'Floral embroidery on the front with decorated borders',
    occasion: 'Casual festive and occasion wear',
    description: 'A rust-orange tunic featuring floral front embroidery and detailed sleeve and hem borders.',
    features: ['V-neckline', 'Long sleeves', 'Floral front embroidery', 'Decorated hem'],
    tags: ['kurti', 'tunic', 'rust', 'orange', 'floral', 'embroidered', 'ethnic'],
  }),
  createWomenProduct({
    id: 18,
    name: 'Orange Embroidered Sharara Set',
    type: 'Sharara suit set',
    price: 3799,
    image: '/images/kurti7.jpeg',
    color: 'Orange',
    fabric: 'Georgette',
    style: 'Embellished top paired with flared sharara pants',
    pattern: 'Scattered embroidery and decorated borders',
    occasion: 'Wedding and festive wear',
    description: 'An orange festive set with an embellished top and matching flared sharara-style pants.',
    features: ['Coordinated top and pants', 'Flared sharara silhouette', 'Embroidered detailing', 'Festive set'],
    tags: ['kurti', 'suit', 'sharara', 'orange', 'embroidered', 'wedding', 'festive'],
  }),
  createWomenProduct({
    id: 19,
    name: 'Ivory Embroidered Festive Set with Wine Blouse',
    type: 'Ethnic set',
    price: 5299,
    image: '/images/kurti8.jpeg',
    color: 'Ivory, wine and gold',
    fabric: 'Banarasi Silk',
    style: 'Ivory embroidered outfit paired with a contrasting wine-colored piece',
    pattern: 'Gold-tone floral and border embroidery',
    occasion: 'Wedding and festive wear',
    description: 'An ivory festive outfit with ornate gold-tone embroidery, shown with a contrasting wine-colored blouse piece.',
    features: ['Ivory base', 'Gold-tone embroidery', 'Contrasting wine-colored piece', 'Ornate border'],
    tags: ['kurti', 'suit', 'ethnic set', 'ivory', 'white', 'wine', 'maroon', 'gold', 'embroidered', 'festive'],
  }),
  createWomenProduct({
    id: 20,
    name: 'Ivory and Wine Mirror-Work Saree',
    type: 'Saree',
    price: 3299,
    image: '/images/sare2.jpeg',
    color: 'Ivory and wine',
    fabric: 'Art Silk',
    style: 'Ivory saree with wine-toned mirror-work accents and ornate borders',
    pattern: 'Mirror-style accents and ornate embroidery',
    occasion: 'Wedding and celebration wear',
    description: 'An ivory saree with wine-toned mirror-work accents, ornate embroidery and heavily decorated borders.',
    features: ['Ivory base', 'Wine-toned mirror-work accents', 'Ornate embroidered borders', 'Festive saree'],
    tags: ['saree', 'sari', 'ivory', 'white', 'wine', 'maroon', 'mirror work', 'embroidered', 'wedding', 'festive'],
  }),
  createWomenProduct({
    id: 21,
    name: 'Navy Blue Heavy-Embroidered Saree',
    type: 'Saree',
    price: 3799,
    image: '/images/sare3.jpeg',
    color: 'Navy blue',
    fabric: 'Tissue Silk',
    style: 'Navy-blue saree with heavy embroidery and an ornate border',
    pattern: 'Dense silver-tone floral and decorative embroidery',
    occasion: 'Wedding and formal festive wear',
    description: 'A navy-blue saree with dense silver-tone embroidery and ornate detailing across the body and border.',
    features: ['Deep navy shade', 'Dense embroidered work', 'Silver-tone details', 'Decorative saree border'],
    tags: ['saree', 'sari', 'navy', 'blue', 'silver', 'embroidered', 'wedding', 'festive'],
  }),
  createWomenProduct({
    id: 22,
    name: 'Sage Green Saree with Mauve Border',
    type: 'Saree',
    price: 3199,
    image: '/images/sare4.jpeg',
    color: 'Sage green and mauve',
    fabric: 'Katan Silk',
    style: 'Saree with a wide decorative border',
    pattern: 'Subtle woven-look body with an ornate border and trim',
    occasion: 'Festive and occasion wear',
    description: 'A sage-green saree paired with a mauve-toned, richly patterned border and decorative trim.',
    features: ['Sage-green body', 'Mauve border', 'Ornate patterned edging', 'Coordinated blouse piece shown'],
    tags: ['saree', 'sari', 'sage', 'green', 'mauve', 'pink', 'border', 'festive'],
  }),
  createWomenProduct({
    id: 23,
    name: 'Rose Pink and Teal Embroidered Saree',
    type: 'Saree',
    price: 3599,
    image: '/images/sare5.jpeg',
    color: 'Rose pink, teal and muted gold',
    fabric: 'Chiffon',
    style: 'Rose-pink saree with teal accents and ornate edging',
    pattern: 'Floral embroidery with decorative border work',
    occasion: 'Wedding and celebration wear',
    description: 'A rose-pink saree with teal accents, floral embroidery, ornate edging and decorative tassel details.',
    features: ['Rose-pink and teal color combination', 'Floral embroidery', 'Ornate borders', 'Decorative tassel details'],
    tags: ['saree', 'sari', 'rose', 'pink', 'teal', 'green', 'floral', 'embroidered', 'wedding', 'festive'],
  }),
  createWomenProduct({
    id: 24,
    name: 'Mauve and Sage Embroidered Suit Set',
    type: 'Suit set',
    price: 3199,
    image: '/images/sare6.jpeg',
    color: 'Dusty mauve and sage green',
    fabric: 'Chanderi',
    style: 'Coordinated suit pieces with embroidered edges',
    pattern: 'Floral embroidery along the borders',
    occasion: 'Festive and occasion wear',
    description: 'A dusty-mauve and sage-green suit set with floral embroidery concentrated along the edges.',
    features: ['Mauve and sage color combination', 'Floral border embroidery', 'Coordinated pieces'],
    tags: ['suit', 'women', 'mauve', 'pink', 'sage', 'green', 'floral', 'embroidered', 'ethnic'],
  }),
  createWomenProduct({
    id: 25,
    name: 'Ivory and Pink Floral-Print Top',
    type: 'Top',
    price: 800,
    image: '/images/top2.jpeg',
    color: 'Ivory and pink',
    fabric: 'Chiffon',
    style: 'Lightweight-looking top with a relaxed drape',
    pattern: 'Large pink floral print',
    occasion: 'Casual and occasion wear',
    description: 'An ivory top with oversized pink floral prints and a soft, draped appearance.',
    features: ['Ivory base', 'Large pink flowers', 'Relaxed draped look'],
    tags: ['top', 'blouse', 'ivory', 'white', 'pink', 'floral', 'printed', 'casual'],
  }),
  createWomenProduct({
    id: 26,
    name: 'Pink Bow-Detail T-Shirt',
    type: 'T-shirt',
    price: 800,
    image: '/images/top3.jpeg',
    color: 'Pink',
    fabric: 'Cotton',
    style: 'Short-sleeve crew-neck T-shirt',
    pattern: 'Small bow detail on the chest',
    occasion: 'Casual wear',
    description: 'A pink short-sleeve T-shirt with a small bow detail at the chest.',
    features: ['Crew neckline', 'Short sleeves', 'Small chest bow detail'],
    tags: ['t shirt', 'tee', 'top', 'pink', 'bow', 'casual'],
  }),
  createWomenProduct({
    id: 27,
    name: 'Ivory T-Shirt with Blue Floral Embroidery',
    type: 'T-shirt',
    price: 800,
    image: '/images/top4.jpeg',
    color: 'Ivory with navy blue',
    fabric: 'Cotton',
    style: 'Short-sleeve crew-neck T-shirt with contrast trim',
    pattern: 'Large blue floral embroidery on the front',
    occasion: 'Casual wear',
    description: 'An ivory T-shirt featuring a bold blue embroidered flower and navy contrast trim.',
    features: ['Ivory base', 'Blue floral chest embroidery', 'Navy neckline and sleeve trim'],
    tags: ['t shirt', 'tee', 'top', 'ivory', 'white', 'blue', 'floral', 'embroidered', 'casual'],
  }),
  createWomenProduct({
    id: 28,
    name: 'Ivory Victory Graphic T-Shirt',
    type: 'T-shirt',
    price: 800,
    image: '/images/top5.jpeg',
    color: 'Ivory with rose-pink print',
    fabric: 'Cambric',
    style: 'Short-sleeve crew-neck T-shirt with side drawstring detail',
    pattern: 'Victory word and star graphic',
    occasion: 'Casual wear',
    description: 'An ivory T-shirt with a rose-pink Victory graphic, star details and adjustable side ties.',
    features: ['Graphic front print', 'Star accents', 'Side drawstring details', 'Short sleeves'],
    tags: ['t shirt', 'tee', 'top', 'ivory', 'white', 'pink', 'graphic', 'victory', 'casual'],
  }),
  createWomenProduct({
    id: 29,
    name: 'Ivory Sheer-Look Floral Blouse',
    type: 'Blouse',
    price: 999,
    image: '/images/top6.jpeg',
    color: 'Ivory with multicolor floral print',
    fabric: 'Chiffon',
    style: 'Short-sleeve V-neck blouse',
    pattern: 'Large multicolor floral print',
    occasion: 'Casual and occasion wear',
    description: 'An ivory blouse with a sheer-looking finish and large multicolor floral print.',
    features: ['V neckline', 'Short sleeves', 'Large floral print', 'Light, sheer-looking appearance'],
    tags: ['blouse', 'top', 'ivory', 'white', 'floral', 'multicolor', 'casual'],
  }),
];

export function findProductById(id) {
  return products.find((product) => product.id === id) || null;
}

function tokenize(value) {
  return value.toLowerCase().split(/[^a-z0-9]+/).filter((token) => token.length > 1);
}

function shuffle(items) {
  const shuffledItems = [...items];

  for (let index = shuffledItems.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffledItems[index], shuffledItems[swapIndex]] = [shuffledItems[swapIndex], shuffledItems[index]];
  }

  return shuffledItems;
}

router.get('/', (req, res) => {
  const category = String(req.query.category || 'All');
  const query = String(req.query.q || '').trim().toLowerCase();
  const requestedLimit = Number(req.query.limit) || 50;
  const limit = Math.min(Math.max(requestedLimit, 1), 50);

  const categoryProducts = category === 'All'
    ? [...products]
    : products.filter((product) => product.category.toLowerCase() === category.toLowerCase());

  if (!query) {
    return res.json(shuffle(categoryProducts).slice(0, limit));
  }

  const queryTokens = tokenize(query);
  const scoredProducts = categoryProducts.map((product) => {
    const searchableText = [
      product.name,
      product.category,
      product.type,
      product.color,
      product.style,
      product.pattern,
      product.occasion,
      product.description,
      ...(product.features || []),
      ...(product.tags || []),
    ].filter(Boolean).join(' ');
    const productTokens = tokenize(searchableText);
    const tokenScores = queryTokens.map((token) => {
      if (productTokens.includes(token)) return 5;
      if (productTokens.some((productToken) => productToken.startsWith(token) || token.startsWith(productToken))) {
        return 2;
      }
      return 0;
    });

    return {
      product,
      directScore: tokenScores.reduce((score, tokenScore) => score + tokenScore, 0),
      matchesEveryToken: tokenScores.every((tokenScore) => tokenScore > 0),
    };
  });

  const rankedProducts = scoredProducts
    .filter(({ matchesEveryToken }) => matchesEveryToken)
    .sort((first, second) => second.directScore - first.directScore)
    .slice(0, limit)
    .map(({ product }) => product);

  return res.json(rankedProducts);
});

export default router;
