import { useSetup } from "../context/SetupContext";
import AccountTypes from "../components/home/AccountTypes";
import CtaBand from "../components/home/CtaBand";
import FeatureCards from "../components/home/FeatureCards";
import FeaturedPlaces from "../components/home/FeaturedPlaces";
import Hero from "../components/home/Hero";
import HowSteps from "../components/home/HowSteps";
import Regions from "../components/home/Regions";
import SampleTrips from "../components/home/SampleTrips";

export default function HomePage() {
  const { setup } = useSetup();
  return (
    <>
      <Hero placeCount={setup?.places.length} roadCount={setup?.roads.length} />
      <Regions />
      <FeaturedPlaces />
      <HowSteps />
      {setup && <SampleTrips />}
      <AccountTypes />
      <FeatureCards />
      <CtaBand />
    </>
  );
}
