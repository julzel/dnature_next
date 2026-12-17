import Image from "next/image";
import type { feedingQuestions } from "../data/questions";

type Condition = (typeof feedingQuestions.body.options)[number][0];

export function DogSilhouette({ condition }: { condition: Condition }) {
  return (
    <Image
      src={`/images/illustrations/body-condition-${condition}.webp`}
      width={544}
      height={568}
      alt=""
      unoptimized
    />
  );
}
