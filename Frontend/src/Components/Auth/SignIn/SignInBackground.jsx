import { useEffect, useRef, useState } from "react";
import "./SignInBackground.css";

const STAR_COUNT = 120;
const MAX_ACTIVE_METEORS = 3;

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function createStars() {
  return Array.from({ length: STAR_COUNT }, (_, id) => {
    const duration = randomBetween(7, 14);
    const driftDuration = randomBetween(24, 55);
    const opacity = randomBetween(0.42, 0.82);

    return {
      id,
      style: {
        "--star-left": `${Math.random() * 100}%`,
        "--star-top": `${Math.random() * 100}%`,
        "--star-size": `${randomBetween(0.7, 1.8)}px`,
        "--star-opacity": opacity,
        "--star-flash-opacity": Math.min(0.96, opacity + randomBetween(0.12, 0.24)),
        "--star-flash-scale": `${randomBetween(1.35, 1.65)}`,
        "--star-dim-opacity": randomBetween(0.15, 0.3),
        "--star-duration": `${duration}s`,
        "--star-delay": `${-Math.random() * duration}s`,
        "--star-drift-x": `${randomBetween(-7, 7)}px`,
        "--star-drift-y": `${randomBetween(-6, 6)}px`,
        "--star-drift-duration": `${driftDuration}s`,
        "--star-drift-delay": `${-Math.random() * driftDuration}s`,
      },
    };
  });
}

function createMeteor(id) {
  const isLong = Math.random() < 0.42;
  const angleDegrees = randomBetween(39, 51);
  const angleRadians = (angleDegrees * Math.PI) / 180;
  const travelDistance = randomBetween(180, 330);
  const travelX = Math.cos(angleRadians) * travelDistance;
  const travelY = Math.sin(angleRadians) * travelDistance;

  return {
    id,
    style: {
      "--meteor-left": `${randomBetween(3, 43)}%`,
      "--meteor-top": `${randomBetween(2, 34)}%`,
      "--meteor-travel-x": `${travelX}px`,
      "--meteor-travel-y": `${travelY}px`,
      "--meteor-travel-x-partial": `${travelX * 0.72}px`,
      "--meteor-travel-y-partial": `${travelY * 0.72}px`,
      "--meteor-angle": `${angleDegrees}deg`,
      "--meteor-tail-length": `${isLong ? randomBetween(154, 190) : randomBetween(76, 98)}px`,
      "--meteor-tail-width": `${randomBetween(0.65, 1.15)}px`,
      "--meteor-head-size": `${randomBetween(0.9, 1.8)}px`,
      "--meteor-opacity": randomBetween(0.48, 0.95),
      "--meteor-duration": `${randomBetween(0.75, 1.45)}s`,
    },
  };
}

function Starfield() {
  const [stars] = useState(createStars);

  return (
    <span className="signin-starfield">
      {stars.map(({ id, style }) => (
        <span className="signin-star" key={id} style={style} />
      ))}
    </span>
  );
}

function ShootingStars() {
  const [meteors, setMeteors] = useState([]);
  const nextId = useRef(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return undefined;
    }

    let spawnTimer;
    let secondMeteorTimer;

    const addMeteor = () => {
      const meteor = createMeteor(nextId.current);
      nextId.current += 1;
      setMeteors((current) => (
        current.length < MAX_ACTIVE_METEORS ? [...current, meteor] : current
      ));
    };

    const scheduleNext = (delay) => {
      spawnTimer = window.setTimeout(() => {
        if (document.visibilityState === "hidden") return;

        addMeteor();
        if (Math.random() < 0.22) {
          secondMeteorTimer = window.setTimeout(
            addMeteor,
            randomBetween(450, 900)
          );
        }
        scheduleNext(randomBetween(1100, 4400));
      }, delay);
    };

    const handleVisibilityChange = () => {
      window.clearTimeout(spawnTimer);
      window.clearTimeout(secondMeteorTimer);
      if (document.visibilityState === "hidden") {
        setMeteors([]);
        return;
      }
      scheduleNext(randomBetween(700, 2400));
    };

    scheduleNext(randomBetween(700, 2600));
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.clearTimeout(spawnTimer);
      window.clearTimeout(secondMeteorTimer);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  const removeMeteor = (meteorId) => {
    setMeteors((current) => current.filter(({ id }) => id !== meteorId));
  };

  return (
    <span className="signin-meteors">
      {meteors.map(({ id, style }) => (
        <span
          className="signin-meteor"
          key={id}
          style={style}
          onAnimationEnd={() => removeMeteor(id)}
        >
          <span className="signin-meteor-head" />
        </span>
      ))}
    </span>
  );
}

export default function SignInBackground() {
  return (
    <div className="signin-background" aria-hidden="true">
      <span className="signin-space-base" />
      <span className="signin-theme-wash signin-wash-admin" />
      <span className="signin-theme-wash signin-wash-management" />
      <span className="signin-theme-wash signin-wash-employee" />
      <span className="signin-cosmic-depth" />
      <Starfield />
      <ShootingStars />
    </div>
  );
}
