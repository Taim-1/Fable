import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { OUTSIDE_CATEGORIES } from '@/data/outside-categories';
import { OutsideCategorySelectPanel } from '@/app/session/OutsideCategorySelectPanel';

afterEach(cleanup);

describe('OutsideCategorySelectPanel', () => {
  it('renders localized categories and sends the selected category to the session', () => {
    const onSelect = vi.fn();
    render(
      <OutsideCategorySelectPanel
        categories={OUTSIDE_CATEGORIES.slice(0, 2)}
        language="en"
        eyebrow="Category"
        heading="Choose a category"
        description="Pick the words for this round."
        allCategoriesLabel="All categories"
        allCategoriesDescription="Use every category."
        onSelect={onSelect}
      />,
    );

    expect(screen.getByText('Choose a category')).toBeTruthy();
    expect(screen.getByText('Everyday foods and familiar dishes.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Food/ }));
    expect(onSelect).toHaveBeenCalledWith('food');

    fireEvent.click(screen.getByRole('button', { name: /All categories/ }));
    expect(onSelect).toHaveBeenLastCalledWith('all');
  });

  it('uses the Arabic category title and description without changing selection ids', () => {
    const onSelect = vi.fn();
    render(
      <OutsideCategorySelectPanel
        categories={OUTSIDE_CATEGORIES.slice(0, 1)}
        language="ar"
        eyebrow="التصنيف"
        heading="اختر تصنيفاً"
        description="اختر كلمات الجولة."
        allCategoriesLabel="كل التصنيفات"
        allCategoriesDescription="كل التصنيفات معاً."
        onSelect={onSelect}
      />,
    );

    expect(screen.getByText('الأكل')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /الأكل/ }));
    expect(onSelect).toHaveBeenCalledWith('food');
  });
});
