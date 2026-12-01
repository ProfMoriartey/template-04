import { Hero } from "@/components/sections/hero/Hero";
import { Statement } from "@/components/sections/statement/Statement";
import { Start } from "@/components/sections/start/Start";
import { Team } from "@/components/sections/team/Team";
import { Services } from "@/components/sections/services/Services";
import { Project } from "@/components/sections/project/Project";
import { Fees } from "@/components/sections/fees/Fees";
import { Faq } from "@/components/sections/faq/Faq";
import { Materials } from "@/components/sections/materials/Materials";
import { Journal } from "@/components/sections/journal/Journal";
import { BuildDirector } from "@/components/build/BuildDirector";

export default function Home() {
  return (
    <main id="main" tabIndex={-1}>
      <Hero />
      <Statement />
      <Start />
      <Team />
      <Services />
      <Project />
      <Fees />
      <Faq />
      <Materials />
      <Journal />
      {/* Mounted here, not in the layout, so it starts only after the sections have hydrated */}
      <BuildDirector />
    </main>
  );
}
