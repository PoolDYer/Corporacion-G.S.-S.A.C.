import { getComposition } from "../composition";
import { LandingExperience } from "./components/LandingExperience";

export default function HomePage() {
  const { registeredModules, clock } = getComposition();
  return (
    <LandingExperience
      limaDate={clock.todayLimaIso()}
      registeredModules={registeredModules}
    />
  );
}
