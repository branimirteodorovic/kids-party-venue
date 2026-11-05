import { inject, Injectable } from '@angular/core';
import { DemoStore, delay, newId } from '../../demo/demo-store';
import { Review } from '../models';

/** What parents can tick after a party, shown as chips on the review and counted on the profile. */
export const REVIEW_TAGS = [
  'Čisto',
  'Ljubazno osoblje',
  'Deca su uživala',
  'Dobra hrana',
  'Dobar animator',
  'Ima gde da se parkira',
  'Tačno na vreme',
];

export const RATING_WORDS = ['', 'Loše', 'Može bolje', 'Dobro', 'Vrlo dobro', 'Odlično!'];

export interface NewReview {
  inquiryId: string;
  rating: number;
  tags: string[];
  text: string;
  anonymous: boolean;
}

/** "Jelena Marković" → "Jelena M." */
export function publicName(fullName: string): string {
  const [first, last] = fullName.trim().split(/\s+/);
  return last ? `${first} ${last[0]}.` : first;
}

@Injectable({ providedIn: 'root' })
export class ReviewsApi {
  private readonly store = inject(DemoStore);

  /** Saves the review for moderation and closes the review link. */
  async submit(input: NewReview): Promise<Review> {
    await delay(null, 600);
    const q = this.store.inquiries().find((i) => i.id === input.inquiryId)!;
    const review: Review = {
      id: newId('r'),
      providerId: q.providerId,
      inquiryId: q.id,
      author: input.anonymous ? 'Roditelj' : publicName(q.parentName),
      date: q.date,
      kids: q.kids,
      childAge: q.childAge,
      rating: input.rating,
      text: input.text.trim(),
      tags: input.tags,
      status: 'pending',
    };
    this.store.update((s) => {
      s.reviews.unshift(review);
      const inquiry = s.inquiries.find((i) => i.id === q.id);
      if (inquiry) inquiry.reviewed = true;
    });
    return review;
  }
}
