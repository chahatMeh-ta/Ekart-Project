import express from 'express';

const router = express.Router();

const products = [
  {
    id: 1,
    name: 'Cotton Kurti',
    category: 'Women',
    price: 1499,
    oldPrice: 1999,
    discount: 25,
    image:
      'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80',
    tags: ['kurti', 'women', 'ethnic', 'fashion'],
  },
  {
    id: 2,
    name: 'Printed Saree',
    category: 'Women',
    price: 2199,
    oldPrice: 2799,
    discount: 21,
    image:
      'https://images.unsplash.com/photo-1583394838336-acd977736f90?auto=format&fit=crop&w=800&q=80',
    tags: ['saree', 'women', 'ethnic', 'fashion'],
  },
  {
    id: 3,
    name: 'Men Polo Shirt',
    category: 'Men',
    price: 1199,
    oldPrice: 1699,
    discount: 29,
    image:
      'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=800&q=80',
    tags: ['shirt', 'men', 'fashion', 'casual'],
  },
  {
    id: 4,
    name: 'Casual Denim',
    category: 'Men',
    price: 2299,
    oldPrice: 2999,
    discount: 23,
    image:
      'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=800&q=80',
    tags: ['jeans', 'men', 'fashion', 'denim'],
  },
  {
    id: 5,
    name: 'Vitamin C Serum',
    category: 'Beauty',
    price: 899,
    oldPrice: 1199,
    discount: 25,
    image:
      'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=800&q=80',
    tags: ['serum', 'beauty', 'skincare'],
  },
  {
    id: 6,
    name: 'Lantern Lamp',
    category: 'Home',
    price: 1799,
    oldPrice: 2399,
    discount: 25,
    image:
      'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=800&q=80',
    tags: ['lamp', 'home', 'decor'],
  },
  {
    id: 7,
    name: 'Bluetooth Speaker',
    category: 'Electronics',
    price: 2499,
    oldPrice: 3299,
    discount: 24,
    image:
      'https://images.unsplash.com/photo-1518444065439-e933c06ce9cd?auto=format&fit=crop&w=800&q=80',
    tags: ['speaker', 'electronics', 'audio'],
  },
];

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
  const requestedLimit = Number(req.query.limit) || 12;
  const limit = Math.min(Math.max(requestedLimit, 1), 50);

  const categoryProducts = category === 'All'
    ? [...products]
    : products.filter((product) => product.category.toLowerCase() === category.toLowerCase());

  if (!query) {
    return res.json(shuffle(categoryProducts).slice(0, limit));
  }

  const queryTokens = tokenize(query);
  const scoredProducts = categoryProducts.map((product) => {
    const productTokens = tokenize([product.name, product.category, ...product.tags].join(' '));
    const directScore = queryTokens.reduce((score, token) => {
      if (productTokens.includes(token)) return score + 5;
      if (productTokens.some((productToken) => productToken.startsWith(token) || token.startsWith(productToken))) {
        return score + 2;
      }
      return score;
    }, 0) + (productTokens.join(' ').includes(query) ? 2 : 0);

    return { product, directScore };
  });

  const directMatches = scoredProducts.filter(({ directScore }) => directScore > 0);
  if (directMatches.length === 0) {
    return res.json([]);
  }

  const relatedTags = new Set(directMatches.flatMap(({ product }) => product.tags));
  const relatedCategories = new Set(directMatches.map(({ product }) => product.category.toLowerCase()));
  const rankedProducts = scoredProducts
    .map(({ product, directScore }) => {
      const sharedTagScore = product.tags.filter((tag) => relatedTags.has(tag)).length * 2;
      const sameCategoryScore = relatedCategories.has(product.category.toLowerCase()) ? 3 : 0;
      return { product, score: directScore * 10 + sharedTagScore + sameCategoryScore };
    })
    .filter(({ score }) => score >= 3)
    .sort((first, second) => second.score - first.score)
    .slice(0, limit)
    .map(({ product }) => product);

  return res.json(rankedProducts);
});

export default router;
