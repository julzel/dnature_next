import { useEffect, useId, useRef, type KeyboardEvent, type MouseEvent } from "react";
import type { PetProfile } from "@/features/experience/data/pet-profiles";
import type { FeedingAnswers } from "../data/questions";
import { FeedingPetReview } from "./feeding-pet-review";
import { FeedingReviewIdentity } from "./feeding-review-identity";
import styles from "./feeding.module.css";

type Props = {
  pets: PetProfile[];
  active: number;
  onSelect: (index: number) => void;
  answers: FeedingAnswers;
  onEdit: (index: number, group: number) => void;
};

export function FeedingReview({ pets, active, onSelect, answers, onEdit }: Props) {
  const id = useId();
  const activeTab = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const tab = activeTab.current;
    const list = tab?.parentElement;
    if (!tab || !list) return;
    const { left, right } = tab.getBoundingClientRect();
    const bounds = list.getBoundingClientRect();
    if (left < bounds.left) list.scrollLeft += left - bounds.left;
    else if (right > bounds.right) list.scrollLeft += right - bounds.right;
  }, [active]);

  if (!pets.length) return null;
  if (pets.length === 1) {
    return <FeedingPetReview pet={pets[0]} index={0} answers={answers} onEdit={onEdit} />;
  }

  const selected = pets[active] ? active : 0;

  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    onSelect(Number(event.currentTarget.value));
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    let next: number;
    switch (event.key) {
      case "ArrowRight": next = (selected + 1) % pets.length; break;
      case "ArrowLeft": next = (selected + pets.length - 1) % pets.length; break;
      case "Home": next = 0; break;
      case "End": next = pets.length - 1; break;
      default: return;
    }
    event.preventDefault();
    onSelect(next);
    document.getElementById(`${id}-tab-${next}`)?.focus();
  }

  return <>
    <div role="tablist" aria-label="Mascotas" className={styles.reviewTabs}>
      {pets.map((pet, index) => (
        <button key={pet.id} type="button" role="tab" value={index}
          ref={selected === index ? activeTab : null}
          id={`${id}-tab-${index}`} aria-controls={`${id}-panel-${index}`}
          aria-selected={selected === index} tabIndex={selected === index ? 0 : -1}
          onClick={handleClick} onKeyDown={handleKeyDown}>
          <FeedingReviewIdentity pet={pet} answers={answers} tab />
        </button>
      ))}
    </div>
    {pets.map((pet, index) => (
      <div key={pet.id} role="tabpanel" id={`${id}-panel-${index}`}
        aria-labelledby={`${id}-tab-${index}`} hidden={selected !== index} tabIndex={0}>
        {selected === index && <FeedingPetReview tabbed pet={pet} index={index} answers={answers} onEdit={onEdit} />}
      </div>
    ))}
  </>;
}
