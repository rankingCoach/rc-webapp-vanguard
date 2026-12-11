import type { ReviewCardItem } from './ReviewCard.types';

export const MockReview: ReviewCardItem = {
  directoryName: 'Google Business Profile',
  avatarIcon: 'google',
  author: 'Alex Example',
  rating: 5,
  message:
    "The location is truly stunning and simultaneously imposing, offering a unique blend of visual magnificence and grandeur that leaves a lasting impression on all who visit. The architecture perfectly complements the natural surroundings, creating an atmosphere that is both awe-inspiring and welcoming. The meticulous attention to detail in the design and layout is apparent, ensuring every corner is both functional and beautiful. This place not only meets expectations but exceeds them, providing a perfect backdrop for memorable experiences. Whether it's the scenic views, the luxurious amenities, or the exceptional service, everything about this place is designed to enchant and satisfy visitors. It's an ideal spot for those looking to immerse themselves in elegance while enjoying top-notch facilities. Each visit feels exclusive and personalized, making it a must-visit destination for discerning guests seeking a blend of comfort and splendor.",
  date: '2024-06-20 12:59:01',
  replies: [
    {
      text: 'Thank you so much!!! Your support means the world to us! We cannot wait to see you again soon for more wonderful photography sessions!',
      publishingStatus: 'PUBLISHED',
      isAIGenerated: false,
      externalId: 'reply1',
    },
  ],
};
