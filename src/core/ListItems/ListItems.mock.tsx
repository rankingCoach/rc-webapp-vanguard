import { Rating } from '@vanguard/Rating/Rating';
import type { ListItemType } from './ListItem/ListItem';

const locations = [
  { title: 'Market Street Coffee', address: '14 Market Street', rating: 4.8, reviews: 120 },
  { title: 'North Park Coffee', address: '28 Park Avenue', rating: 4.5, reviews: 92 },
  { title: 'Riverside Coffee', address: '4 River Road', rating: 4.6, reviews: 84 },
  { title: 'Station Coffee', address: '31 Station Road', rating: 4.2, reviews: 65 },
];

export const ListItemsMock = (): ListItemType<string>[] =>
  locations.map(({ title, address, rating, reviews }, index) => ({
    id: title,
    element: title,
    left: index + 1,
    title,
    content: (
      <>
        <Rating value={rating} size={12} /> ({reviews})
      </>
    ),
    last: address,
    right: 'Coffee shop',
    highlighted: index === 0,
  }));
