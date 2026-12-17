import type { Language } from '@/domain/types';
import type { OutsideCategory, OutsideSelectionId } from '@/data/outside-categories';

interface OutsideCategorySelectPanelProps {
  readonly categories: readonly OutsideCategory[];
  readonly language: Language;
  readonly eyebrow: string;
  readonly heading: string;
  readonly description: string;
  readonly allCategoriesLabel: string;
  readonly allCategoriesDescription: string;
  readonly onSelect: (category: OutsideSelectionId) => void;
}

export function OutsideCategorySelectPanel({
  categories,
  language,
  eyebrow,
  heading,
  description,
  allCategoriesLabel,
  allCategoriesDescription,
  onSelect,
}: OutsideCategorySelectPanelProps): JSX.Element {
  return (
    <div className="session-card category-select-card">
      <span className="eyebrow">{eyebrow} · 9</span>
      <h2>{heading}</h2>
      <p>{description}</p>
      <div className="outside-category-grid">
        {categories.map(category => (
          <button
            type="button"
            key={category.id}
            className="outside-category-card"
            onClick={() => onSelect(category.id)}
          >
            <img src={category.image} alt="" loading="lazy" />
            <span>
              <strong>{category.title[language]}</strong>
              <small>{category.description[language]}</small>
            </span>
            <i aria-hidden="true">↗</i>
          </button>
        ))}
        <button
          type="button"
          className="outside-category-card outside-category-card--all"
          onClick={() => onSelect('all')}
        >
          <img src="/categories/all.svg" alt="" loading="lazy" />
          <span>
            <strong>{allCategoriesLabel}</strong>
            <small>{allCategoriesDescription}</small>
          </span>
          <i aria-hidden="true">↗</i>
        </button>
      </div>
    </div>
  );
}
