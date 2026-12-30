import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useCosmicConsent, type CosmicConsent } from "@/hooks/use-cosmic-consent";
import { loadBirthDataFor, saveBirthDataFor } from "@/lib/birth-data-storage";
import { persistBirthData } from "@/lib/birth-data-sync";
import { useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useTutorialStart } from "@/contexts/tutorial-context";
import { usePageMeta } from "@/hooks/use-page-meta";
import { 
  Moon, 
  Sun, 
  Star, 
  Calendar, 
  ChevronRight,
  Sparkles,
  Settings2,
  RefreshCw,
  Loader2,
  MessageSquareText,
  Lightbulb
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { apiRequest } from "@/lib/queryClient";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CosmicCalendarView } from "@/components/cosmic-calendar-view";
import { cosmicStorageKey } from "@/lib/cosmic-profile-storage";
import {
  APPROXIMATE_CHART_NOTE,
  APPROXIMATE_SIDEREAL_NOTE,
  hasBirthTime,
  hasChartAngleInputs,
  missingChartAngleNote,
} from "@shared/cosmic-chart-limits";

interface AstrologyNote {
  id: string;
  date: string;
  content: string;
  moonPhase?: string;
}

type ZodiacSystem = "tropical" | "sidereal";

interface PlanetPlacement {
  planet: string;
  sign: string;
  degree: number;
}

interface BirthChart {
  birthDate: string;
  birthTime: string;
  birthPlace: string;
  zodiacSystem: ZodiacSystem;
  sunSign?: string;
  moonSign?: string;
  risingSign?: string;
  placements?: PlanetPlacement[];
}

interface CosmicEvent {
  date: string;
  event: string;
  type: "moon" | "retrograde" | "transit";
  description: string;
}

const NOTES_KEY = "dw_astrology_notes";

function getStoredNotes(ownerId: string | null): AstrologyNote[] {
  try {
    const stored = JSON.parse(localStorage.getItem(cosmicStorageKey(NOTES_KEY, ownerId)) ?? "null");
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
}

function saveNote(ownerId: string | null, note: AstrologyNote): AstrologyNote[] {
  const notes = getStoredNotes(ownerId);
  notes.unshift(note);
  const recent = notes.slice(0, 30);
  localStorage.setItem(cosmicStorageKey(NOTES_KEY, ownerId), JSON.stringify(recent));
  return recent;
}

function getMoonPhase(): string {
  const phases = ["New Moon", "Waxing Crescent", "First Quarter", "Waxing Gibbous", "Full Moon", "Waning Gibbous", "Last Quarter", "Waning Crescent"];
  const now = new Date();
  const lunarCycle = 29.53;
  const knownNewMoon = new Date("2024-01-11");
  const daysSinceNew = (now.getTime() - knownNewMoon.getTime()) / (1000 * 60 * 60 * 24);
  const phaseIndex = Math.floor((daysSinceNew % lunarCycle) / (lunarCycle / 8)) % 8;
  return phases[phaseIndex];
}

function getMoonPhaseGuidance(phase: string): string {
  const guidance: Record<string, string> = {
    "New Moon": "A time for new beginnings and setting intentions. Plant seeds for what you want to grow.",
    "Waxing Crescent": "Nurture your intentions. Take small steps forward with focus and determination.",
    "First Quarter": "Time for action and decisions. Face challenges head-on and push through obstacles.",
    "Waxing Gibbous": "Refine and adjust. Trust the process and stay committed to your path.",
    "Full Moon": "Celebration and release. Acknowledge achievements and let go of what no longer serves you.",
    "Waning Gibbous": "Share wisdom and practice gratitude. Reflect on lessons learned.",
    "Last Quarter": "Release and forgive. Clear space for new growth by letting go of the old.",
    "Waning Crescent": "Rest and restore. Prepare for the next cycle with quiet reflection.",
  };
  return guidance[phase] || "Tune into your inner wisdom today.";
}

const ZODIAC_SIGNS = [
  "Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo",
  "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"
];

const AYANAMSA_OFFSET = 24;

function getSunSign(birthDate: string, system: ZodiacSystem = "tropical"): string {
  const date = new Date(birthDate);
  const month = date.getMonth() + 1;
  const day = date.getDate();
  
  const tropicalSigns = [
    { sign: "Capricorn", start: [12, 22], end: [1, 19] },
    { sign: "Aquarius", start: [1, 20], end: [2, 18] },
    { sign: "Pisces", start: [2, 19], end: [3, 20] },
    { sign: "Aries", start: [3, 21], end: [4, 19] },
    { sign: "Taurus", start: [4, 20], end: [5, 20] },
    { sign: "Gemini", start: [5, 21], end: [6, 20] },
    { sign: "Cancer", start: [6, 21], end: [7, 22] },
    { sign: "Leo", start: [7, 23], end: [8, 22] },
    { sign: "Virgo", start: [8, 23], end: [9, 22] },
    { sign: "Libra", start: [9, 23], end: [10, 22] },
    { sign: "Scorpio", start: [10, 23], end: [11, 21] },
    { sign: "Sagittarius", start: [11, 22], end: [12, 21] },
  ];
  
  let tropicalSign = "Capricorn";
  for (const { sign, start, end } of tropicalSigns) {
    if (
      (month === start[0] && day >= start[1]) ||
      (month === end[0] && day <= end[1])
    ) {
      tropicalSign = sign;
      break;
    }
  }
  
  if (system === "sidereal") {
    const siderealSigns = [
      { sign: "Capricorn", start: [1, 15], end: [2, 12] },
      { sign: "Aquarius", start: [2, 13], end: [3, 14] },
      { sign: "Pisces", start: [3, 15], end: [4, 13] },
      { sign: "Aries", start: [4, 14], end: [5, 14] },
      { sign: "Taurus", start: [5, 15], end: [6, 14] },
      { sign: "Gemini", start: [6, 15], end: [7, 16] },
      { sign: "Cancer", start: [7, 17], end: [8, 16] },
      { sign: "Leo", start: [8, 17], end: [9, 16] },
      { sign: "Virgo", start: [9, 17], end: [10, 16] },
      { sign: "Libra", start: [10, 17], end: [11, 15] },
      { sign: "Scorpio", start: [11, 16], end: [12, 15] },
      { sign: "Sagittarius", start: [12, 16], end: [1, 14] },
    ];
    
    for (const { sign, start, end } of siderealSigns) {
      if (start[0] > end[0]) {
        if ((month === start[0] && day >= start[1]) || (month === end[0] && day <= end[1])) {
          return sign;
        }
      } else if ((month === start[0] && day >= start[1]) || (month === end[0] && day <= end[1])) {
        return sign;
      }
    }
    return "Sagittarius";
  }
  
  return tropicalSign;
}

interface Aspect {
  planet1: string;
  planet2: string;
  type: "conjunction" | "opposition" | "trine" | "square" | "sextile";
  orb: number;
}

function calculatePlacements(birthDate: string, birthTime: string, birthPlace: string, system: ZodiacSystem): PlanetPlacement[] {
  const date = new Date(birthDate + "T00:00");
  const dayOfYear = Math.floor((date.getTime() - new Date(date.getFullYear(), 0, 0).getTime()) / (1000 * 60 * 60 * 24));
  const hour = hasBirthTime(birthTime) ? parseInt(birthTime.split(":")[0]) : 12;
  const minute = hasBirthTime(birthTime) ? parseInt(birthTime.split(":")[1]) : 0;
  const hourDecimal = hour + minute / 60;
  
  const getSign = (degree: number): string => {
    let adjustedDegree = degree;
    if (system === "sidereal") {
      adjustedDegree = (degree - AYANAMSA_OFFSET + 360) % 360;
    }
    return ZODIAC_SIGNS[Math.floor(adjustedDegree / 30) % 12];
  };
  
  const sunDegree = ((dayOfYear / 365.25) * 360 + 280) % 360;
  
  const moonCycle = 27.3;
  const moonDegree = ((dayOfYear / moonCycle) * 360 + hour * 0.5) % 360;
  
  const risingDegree = (hourDecimal * 15 + (dayOfYear / 365.25) * 360) % 360;
  const descendantDegree = (risingDegree + 180) % 360;
  const midheavenDegree = (risingDegree + 270) % 360;
  const imumCoeliDegree = (midheavenDegree + 180) % 360;
  const vertexDegree = (risingDegree + 90 + (hourDecimal * 2)) % 360;
  
  const mercuryDegree = (sunDegree + 15 + (dayOfYear % 88) * 4) % 360;
  const venusDegree = (sunDegree - 20 + (dayOfYear % 225) * 1.6) % 360;
  const marsDegree = ((dayOfYear / 687) * 360 + 45) % 360;
  const jupiterDegree = ((dayOfYear / 4333) * 360 + 120) % 360;
  const saturnDegree = ((dayOfYear / 10759) * 360 + 200) % 360;
  const uranusDegree = ((dayOfYear / 30687) * 360 + 50) % 360;
  const neptuneDegree = ((dayOfYear / 60182) * 360 + 355) % 360;
  const plutoDegree = ((dayOfYear / 90560) * 360 + 300) % 360;
  
  return [
    { planet: "Sun", sign: getSign(sunDegree), degree: Math.round(sunDegree % 30) },
    { planet: "Moon", sign: getSign(moonDegree), degree: Math.round(moonDegree % 30) },
    ...(hasChartAngleInputs(birthTime, birthPlace) ? [
      { planet: "Ascendant", sign: getSign(risingDegree), degree: Math.round(risingDegree % 30) },
      { planet: "Descendant", sign: getSign(descendantDegree), degree: Math.round(descendantDegree % 30) },
      { planet: "Midheaven", sign: getSign(midheavenDegree), degree: Math.round(midheavenDegree % 30) },
      { planet: "Imum Coeli", sign: getSign(imumCoeliDegree), degree: Math.round(imumCoeliDegree % 30) },
      { planet: "Vertex", sign: getSign(vertexDegree), degree: Math.round(vertexDegree % 30) },
    ] : []),
    { planet: "Mercury", sign: getSign(mercuryDegree), degree: Math.round(mercuryDegree % 30) },
    { planet: "Venus", sign: getSign(venusDegree), degree: Math.round(venusDegree % 30) },
    { planet: "Mars", sign: getSign(marsDegree), degree: Math.round(marsDegree % 30) },
    { planet: "Jupiter", sign: getSign(jupiterDegree), degree: Math.round(jupiterDegree % 30) },
    { planet: "Saturn", sign: getSign(saturnDegree), degree: Math.round(saturnDegree % 30) },
    { planet: "Uranus", sign: getSign(uranusDegree), degree: Math.round(uranusDegree % 30) },
    { planet: "Neptune", sign: getSign(neptuneDegree), degree: Math.round(neptuneDegree % 30) },
    { planet: "Pluto", sign: getSign(plutoDegree), degree: Math.round(plutoDegree % 30) },
  ];
}

function calculateAspects(placements: PlanetPlacement[]): Aspect[] {
  const aspects: Aspect[] = [];
  const planets = placements.filter(p => 
    !["Descendant", "Imum Coeli", "Vertex"].includes(p.planet)
  );
  
  const getAbsoluteDegree = (p: PlanetPlacement): number => {
    const signIndex = ZODIAC_SIGNS.indexOf(p.sign);
    return signIndex * 30 + p.degree;
  };
  
  const aspectTypes: { name: Aspect["type"]; angle: number; orb: number }[] = [
    { name: "conjunction", angle: 0, orb: 8 },
    { name: "opposition", angle: 180, orb: 8 },
    { name: "trine", angle: 120, orb: 8 },
    { name: "square", angle: 90, orb: 7 },
    { name: "sextile", angle: 60, orb: 6 },
  ];
  
  for (let i = 0; i < planets.length; i++) {
    for (let j = i + 1; j < planets.length; j++) {
      const deg1 = getAbsoluteDegree(planets[i]);
      const deg2 = getAbsoluteDegree(planets[j]);
      let diff = Math.abs(deg1 - deg2);
      if (diff > 180) diff = 360 - diff;
      
      for (const aspect of aspectTypes) {
        const orb = Math.abs(diff - aspect.angle);
        if (orb <= aspect.orb) {
          aspects.push({
            planet1: planets[i].planet,
            planet2: planets[j].planet,
            type: aspect.name,
            orb: Math.round(orb * 10) / 10,
          });
          break;
        }
      }
    }
  }
  
  return aspects;
}

function getUpcomingCosmicEvents(): CosmicEvent[] {
  const now = new Date();
  const events: CosmicEvent[] = [];
  
  const lunarCycle = 29.53;
  const knownNewMoon = new Date("2024-01-11");
  const daysSinceNew = (now.getTime() - knownNewMoon.getTime()) / (1000 * 60 * 60 * 24);
  const daysInCurrentCycle = daysSinceNew % lunarCycle;
  
  const nextNewMoon = new Date(now.getTime() + (lunarCycle - daysInCurrentCycle) * 24 * 60 * 60 * 1000);
  const nextFullMoon = new Date(now.getTime() + ((lunarCycle / 2) - daysInCurrentCycle + (daysInCurrentCycle > lunarCycle / 2 ? lunarCycle : 0)) * 24 * 60 * 60 * 1000);
  
  events.push({
    date: nextNewMoon.toISOString().split("T")[0],
    event: "New Moon",
    type: "moon",
    description: "Set intentions and plant seeds for new beginnings"
  });
  
  events.push({
    date: nextFullMoon.toISOString().split("T")[0],
    event: "Full Moon",
    type: "moon",
    description: "Harvest what you've grown and release what no longer serves"
  });
  
  const retrogradeStart = new Date(now.getTime() + 15 * 24 * 60 * 60 * 1000);
  events.push({
    date: retrogradeStart.toISOString().split("T")[0],
    event: "Mercury Retrograde",
    type: "retrograde",
    description: "Review, reflect, and revisit. Avoid major decisions if possible"
  });
  
  return events.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString(undefined, { 
    weekday: "short", 
    month: "short", 
    day: "numeric" 
  });
}

const ZODIAC_SYMBOLS: Record<string, string> = {
  "Aries": "♈",
  "Taurus": "♉",
  "Gemini": "♊",
  "Cancer": "♋",
  "Leo": "♌",
  "Virgo": "♍",
  "Libra": "♎",
  "Scorpio": "♏",
  "Sagittarius": "♐",
  "Capricorn": "♑",
  "Aquarius": "♒",
  "Pisces": "♓"
};

const PLANET_SYMBOLS: Record<string, string> = {
  "Sun": "☉",
  "Moon": "☽",
  "Ascendant": "Asc",
  "Descendant": "Dsc",
  "Midheaven": "MC",
  "Imum Coeli": "IC",
  "Vertex": "Vx",
  "Mercury": "☿",
  "Venus": "♀",
  "Mars": "♂",
  "Jupiter": "♃",
  "Saturn": "♄",
  "Uranus": "♅",
  "Neptune": "♆",
  "Pluto": "♇"
};

const ASPECT_SYMBOLS: Record<string, string> = {
  "conjunction": "☌",
  "opposition": "☍",
  "trine": "△",
  "square": "□",
  "sextile": "⚹"
};

const ASPECT_COLORS: Record<string, string> = {
  "conjunction": "#f97316",
  "opposition": "#ef4444",
  "trine": "#22c55e",
  "square": "#dc2626",
  "sextile": "#3b82f6"
};

const ASPECT_DESCRIPTIONS: Record<string, string> = {
  "conjunction": "Planets blend their energies intensely",
  "opposition": "Creates tension that seeks balance",
  "trine": "Harmonious flow of energy",
  "square": "Dynamic tension driving growth",
  "sextile": "Opportunities for creative expression"
};

const ZODIAC_COLORS: Record<string, string> = {
  "Aries": "#ef4444",
  "Taurus": "#22c55e",
  "Gemini": "#eab308",
  "Cancer": "#6366f1",
  "Leo": "#f97316",
  "Virgo": "#84cc16",
  "Libra": "#ec4899",
  "Scorpio": "#dc2626",
  "Sagittarius": "#8b5cf6",
  "Capricorn": "#64748b",
  "Aquarius": "#06b6d4",
  "Pisces": "#a855f7"
};

function BirthChartWheel({ placements }: { placements: PlanetPlacement[] }) {
  const size = 280;
  const center = size / 2;
  const outerRadius = center - 10;
  const middleRadius = outerRadius - 30;
  const innerRadius = middleRadius - 40;
  
  const getSignIndex = (sign: string): number => ZODIAC_SIGNS.indexOf(sign);
  
  const getAngleForPlacement = (sign: string, degree: number): number => {
    const signIndex = getSignIndex(sign);
    const signStartAngle = signIndex * 30;
    return signStartAngle + degree - 90;
  };
  
  const polarToCartesian = (angle: number, radius: number): { x: number; y: number } => {
    const rad = (angle * Math.PI) / 180;
    return {
      x: center + radius * Math.cos(rad),
      y: center + radius * Math.sin(rad)
    };
  };
  
  return (
    <div className="flex justify-center py-4" data-testid="birth-chart-wheel">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="overflow-visible">
        <circle 
          cx={center} 
          cy={center} 
          r={outerRadius} 
          fill="none" 
          stroke="currentColor" 
          strokeOpacity={0.2} 
          strokeWidth={1} 
        />
        <circle 
          cx={center} 
          cy={center} 
          r={middleRadius} 
          fill="none" 
          stroke="currentColor" 
          strokeOpacity={0.2} 
          strokeWidth={1} 
        />
        <circle 
          cx={center} 
          cy={center} 
          r={innerRadius} 
          fill="none" 
          stroke="currentColor" 
          strokeOpacity={0.1} 
          strokeWidth={1} 
        />
        
        {ZODIAC_SIGNS.map((sign, i) => {
          const startAngle = i * 30 - 90;
          const endAngle = (i + 1) * 30 - 90;
          const midAngle = startAngle + 15;
          
          const start = polarToCartesian(startAngle, outerRadius);
          const end = polarToCartesian(endAngle, outerRadius);
          const innerStart = polarToCartesian(startAngle, middleRadius);
          
          const symbolPos = polarToCartesian(midAngle, (outerRadius + middleRadius) / 2);
          
          return (
            <g key={sign}>
              <line 
                x1={innerStart.x} 
                y1={innerStart.y} 
                x2={start.x} 
                y2={start.y} 
                stroke="currentColor" 
                strokeOpacity={0.15} 
                strokeWidth={1} 
              />
              <text 
                x={symbolPos.x} 
                y={symbolPos.y} 
                textAnchor="middle" 
                dominantBaseline="central"
                fill={ZODIAC_COLORS[sign]}
                fontSize="14"
                fontWeight="bold"
              >
                {ZODIAC_SYMBOLS[sign]}
              </text>
            </g>
          );
        })}
        
        {placements.map((placement, i) => {
          const angle = getAngleForPlacement(placement.sign, placement.degree);
          const pos = polarToCartesian(angle, (middleRadius + innerRadius) / 2);
          const labelPos = polarToCartesian(angle, innerRadius - 15);
          
          return (
            <g key={placement.planet}>
              <circle 
                cx={pos.x} 
                cy={pos.y} 
                r={12} 
                fill={ZODIAC_COLORS[placement.sign]}
                fillOpacity={0.2}
                stroke={ZODIAC_COLORS[placement.sign]}
                strokeWidth={1.5}
              />
              <text 
                x={pos.x} 
                y={pos.y} 
                textAnchor="middle" 
                dominantBaseline="central"
                fontSize={placement.planet === "Rising" ? "8" : "12"}
                fontWeight="bold"
                fill="currentColor"
              >
                {PLANET_SYMBOLS[placement.planet]}
              </text>
            </g>
          );
        })}
        
        <circle 
          cx={center} 
          cy={center} 
          r={8} 
          fill="currentColor" 
          fillOpacity={0.1} 
        />
      </svg>
    </div>
  );
}

function calculateLifePathNumber(birthDate: string): number {
  if (!birthDate) return 0;
  
  const digits = birthDate.replace(/-/g, "").split("").map(Number);
  
  let sum = digits.reduce((a, b) => a + b, 0);
  
  while (sum > 9 && sum !== 11 && sum !== 22 && sum !== 33) {
    sum = sum.toString().split("").map(Number).reduce((a, b) => a + b, 0);
  }
  
  return sum;
}

const LIFE_PATH_MEANINGS: Record<number, { title: string; description: string; traits: string[]; challenges: string[] }> = {
  1: {
    title: "The Leader",
    description: "You are here to pioneer new paths and develop independence. Your journey is about learning to trust yourself and lead with confidence.",
    traits: ["Independent", "Original", "Ambitious", "Innovative", "Self-reliant"],
    challenges: ["Stubbornness", "Isolation", "Ego dominance"]
  },
  2: {
    title: "The Peacemaker",
    description: "Your purpose involves partnership, diplomacy, and bringing harmony. You're here to cooperate, support, and balance.",
    traits: ["Diplomatic", "Sensitive", "Cooperative", "Patient", "Intuitive"],
    challenges: ["Over-sensitivity", "Codependency", "Indecision"]
  },
  3: {
    title: "The Creative",
    description: "Self-expression and creativity are your gifts. You're here to inspire others through your joy, artistry, and communication.",
    traits: ["Creative", "Expressive", "Optimistic", "Social", "Inspiring"],
    challenges: ["Scattered energy", "Self-doubt", "Superficiality"]
  },
  4: {
    title: "The Builder",
    description: "You create lasting foundations through discipline and hard work. Your path involves structure, order, and practical achievement.",
    traits: ["Reliable", "Practical", "Disciplined", "Organized", "Patient"],
    challenges: ["Rigidity", "Workaholic tendencies", "Resistance to change"]
  },
  5: {
    title: "The Adventurer",
    description: "Freedom and change are your essence. You're here to experience life fully and help others embrace transformation.",
    traits: ["Adventurous", "Versatile", "Curious", "Adaptable", "Magnetic"],
    challenges: ["Restlessness", "Overindulgence", "Lack of commitment"]
  },
  6: {
    title: "The Nurturer",
    description: "Love, responsibility, and service define your path. You're here to create harmony in home and community.",
    traits: ["Nurturing", "Responsible", "Loving", "Protective", "Harmonious"],
    challenges: ["Over-giving", "Perfectionism", "Self-sacrifice"]
  },
  7: {
    title: "The Seeker",
    description: "Wisdom and spiritual understanding are your calling. You're here to discover deeper truths and share your insights.",
    traits: ["Analytical", "Intuitive", "Wise", "Introspective", "Spiritual"],
    challenges: ["Isolation", "Skepticism", "Disconnection from emotions"]
  },
  8: {
    title: "The Powerhouse",
    description: "Material and spiritual abundance are your domain. You're here to master the balance of power, money, and purpose.",
    traits: ["Ambitious", "Authoritative", "Successful", "Resilient", "Visionary"],
    challenges: ["Materialism", "Control issues", "Workaholism"]
  },
  9: {
    title: "The Humanitarian",
    description: "Compassion and universal love guide your purpose. You're here to serve humanity and let go of the personal.",
    traits: ["Compassionate", "Wise", "Generous", "Idealistic", "Creative"],
    challenges: ["Detachment", "Martyrdom", "Unrealistic expectations"]
  },
  11: {
    title: "The Intuitive (Master Number)",
    description: "You carry heightened intuition and spiritual awareness. Your path involves inspiring others through your vision.",
    traits: ["Visionary", "Intuitive", "Inspiring", "Sensitive", "Illuminating"],
    challenges: ["Nervous energy", "Self-doubt", "Overwhelm"]
  },
  22: {
    title: "The Master Builder (Master Number)",
    description: "You have the potential to turn dreams into reality on a grand scale. Your purpose involves building something lasting for humanity.",
    traits: ["Visionary", "Practical", "Powerful", "Disciplined", "Transformative"],
    challenges: ["Overwhelm", "Self-imposed pressure", "Unrealistic goals"]
  },
  33: {
    title: "The Master Teacher (Master Number)",
    description: "You embody unconditional love and spiritual teaching. Your path involves uplifting humanity through compassion.",
    traits: ["Loving", "Inspiring", "Healing", "Selfless", "Spiritual"],
    challenges: ["Self-neglect", "Martyrdom", "Extreme sensitivity"]
  },
};

const HOROSCOPE_READINGS: Record<string, { daily: string; weekly: string; monthly: string }> = {
  Aries: {
    daily: "Your fiery energy is well-aspected today. Channel your natural leadership into a creative project or meaningful conversation.",
    weekly: "This week invites you to balance action with reflection. The universe supports bold moves, but not impulsive ones.",
    monthly: "A month of transformation awaits. Old patterns are ready to release, making space for authentic self-expression."
  },
  Taurus: {
    daily: "Comfort and stability call to you today. Honor your need for groundedness while remaining open to small changes.",
    weekly: "Financial and material matters come into focus. Trust your practical wisdom while staying flexible.",
    monthly: "Relationships deepen this month. Your steady presence is a gift to those around you."
  },
  Gemini: {
    daily: "Your curious mind is extra active. Follow the threads of conversation and connection that light you up.",
    weekly: "Communication flows smoothly. Express your truth with both wit and heart.",
    monthly: "Learning opportunities abound. Whether formal study or life lessons, you're absorbing wisdom."
  },
  Cancer: {
    daily: "Emotional tides may be strong. Create a nurturing space for yourself and honor what arises.",
    weekly: "Home and family themes are highlighted. Tend to your inner and outer sanctuaries.",
    monthly: "Deep healing is available. Trust your intuition as it guides you toward emotional freedom."
  },
  Leo: {
    daily: "Your natural radiance shines bright. Share your warmth generously while also receiving appreciation.",
    weekly: "Creative expression is your medicine this week. Play, create, and let your heart lead.",
    monthly: "Recognition for your efforts is coming. Stay authentic rather than seeking validation."
  },
  Virgo: {
    daily: "Details matter today, but don't lose sight of the bigger picture. Balance precision with perspective.",
    weekly: "Health and wellness routines benefit from attention. Small adjustments create lasting change.",
    monthly: "Service to others brings fulfillment, but remember to serve yourself too."
  },
  Libra: {
    daily: "Harmony in relationships is your focus. Seek balance without abandoning your own needs.",
    weekly: "Beauty and aesthetics inspire you. Surround yourself with what pleases your senses.",
    monthly: "Partnerships of all kinds are evolving. Honest communication creates deeper connection."
  },
  Scorpio: {
    daily: "Intensity is your ally today. Channel your depth into transformation rather than control.",
    weekly: "Hidden truths may surface. Face them with courage and compassion.",
    monthly: "Powerful regeneration is available. Let go of what's ready to die so new life can emerge."
  },
  Sagittarius: {
    daily: "Adventure calls, even in small ways. Expand your horizons through learning or exploration.",
    weekly: "Philosophy and meaning-making are highlighted. What beliefs are ready to evolve?",
    monthly: "Travel or higher education themes arise. Follow your quest for truth and wisdom."
  },
  Capricorn: {
    daily: "Your ambition is well-supported. Take practical steps toward long-term goals with patience.",
    weekly: "Career and public life demand attention. Lead with integrity and persistence.",
    monthly: "Structure and discipline serve your highest vision. Build foundations that will last."
  },
  Aquarius: {
    daily: "Your unique perspective is needed. Share your innovative ideas without attachment to outcomes.",
    weekly: "Community and collaboration themes arise. Find your tribe and contribute your gifts.",
    monthly: "Revolutionary changes are brewing. Trust your vision even when others don't understand."
  },
  Pisces: {
    daily: "Dreams and intuition are heightened. Pay attention to symbols and synchronicities.",
    weekly: "Spiritual practices nourish your soul. Make time for meditation, art, or sacred rest.",
    monthly: "Compassion flows through you. Set healthy boundaries while remaining open-hearted."
  },
};

export default function AstrologyPage() {
  const { user, isLoading: authLoading } = useAuth();
  const { consent } = useCosmicConsent();
  const userId = user?.id ?? null;
  return <AstrologyPageContent key={authLoading ? "loading" : cosmicStorageKey("astrology", userId)} userId={userId} authLoading={authLoading} consent={consent} />;
}

function AstrologyPageContent({ userId, authLoading, consent }: { userId: string | null; authLoading: boolean; consent: CosmicConsent }) {
  usePageMeta("Cosmic Insights", "Explore your birth chart, lunar cycles, and cosmic transits.");
  useTutorialStart("astrology", 1000);
  const [notes, setNotes] = useState(() => authLoading ? [] : getStoredNotes(userId));
  const [newNote, setNewNote] = useState("");
  const [noteError, setNoteError] = useState(false);
  // Identity-bound chart state: the record is kept alongside its owner and
  // only rendered when the owner matches the current identity, so one
  // account's (or a guest's) details never show for anyone else.
  const [ownedChart, setOwnedChart] = useState<{ ownerId: string | null; chart: BirthChart | null } | null>(null);
  const birthChart = !authLoading && ownedChart && ownedChart.ownerId === userId ? ownedChart.chart : null;
  const setBirthChart = (chart: BirthChart) => setOwnedChart({ ownerId: userId, chart });
  const [chartDialogOpen, setChartDialogOpen] = useState(false);
  const [birthDate, setBirthDate] = useState("");
  const [birthTime, setBirthTime] = useState("");
  const [birthPlace, setBirthPlace] = useState("");
  const [zodiacSystem, setZodiacSystem] = useState<ZodiacSystem>("tropical");

  // Hydrate once auth state is known: owner-scoped device cache first, then
  // (for logged-in users) the account's server-side chart so details follow
  // the user across devices.
  useEffect(() => {
    if (authLoading) return;
    const local = loadBirthDataFor(userId) as BirthChart | null;
    if (local?.birthDate) {
      setOwnedChart({
        ownerId: userId,
        chart: { ...local, placements: calculatePlacements(local.birthDate, local.birthTime ?? "", local.birthPlace ?? "", local.zodiacSystem) },
      });
      if (local.zodiacSystem) setZodiacSystem(local.zodiacSystem);
      return;
    }
    if (!userId) {
      setOwnedChart({ ownerId: null, chart: null });
      return;
    }
    let cancelled = false;
    fetch("/api/astrology/chart", { credentials: "include" })
      .then(async res => {
        if (!res.ok || cancelled) return;
        const server = await res.json();
        if (!server?.birthDate || cancelled) return;
        const zs: ZodiacSystem = server.zodiacSystem === "sidereal" ? "sidereal" : "tropical";
        const place = [server.birthCity, server.birthState, server.birthCountry].filter(Boolean).join(", ");
        const chart: BirthChart = {
          birthDate: server.birthDate,
          birthTime: server.birthTime ?? "",
          birthPlace: place,
          zodiacSystem: zs,
          sunSign: getSunSign(server.birthDate, zs),
          placements: calculatePlacements(server.birthDate, server.birthTime ?? "", place, zs),
        };
        saveBirthDataFor(chart, userId);
        setOwnedChart({ ownerId: userId, chart });
        setZodiacSystem(zs);
      })
      .catch(() => { /* offline / no chart — page works without one */ });
    return () => { cancelled = true; };
  }, [authLoading, userId]);
  const [aiReading, setAiReading] = useState<string | null>(null);
  const [readingType, setReadingType] = useState<"day" | "chart" | "pattern">("day");
  
  const aiReadingMutation = useMutation({
    mutationFn: async (type: "day" | "chart" | "pattern") => {
      const moonPhaseNow = getMoonPhase();
      const lifePathNum = consent.useNumerologyInGuidance && birthChart?.birthDate ? calculateLifePathNumber(birthChart.birthDate) : null;
      const lifePathMeaning = lifePathNum ? LIFE_PATH_MEANINGS[lifePathNum] : null;
      const placementsSummary = consent.useAstrologyInGuidance ? birthChart?.placements?.map(p =>
        `${p.planet} in ${p.sign} at ${p.degree} degrees`
      ).join(", ") : undefined;
      const reflectionContext = [
        `Estimated moon phase: ${moonPhaseNow}`,
        placementsSummary ? `Approximate chart placements: ${placementsSummary}` : undefined,
        lifePathNum ? `Life Path Number ${lifePathNum} (${lifePathMeaning?.title ?? ""})` : undefined,
      ].filter(Boolean).join(". ");
      
      const voiceRules = `Follow this 4-step response structure strictly:
1. GROUND: Start with "Pause for a second." or similar grounding phrase
2. NAME: Name what's present (the energy, feeling, or cosmic theme)
3. SHIFT: Offer a gentle perspective shift or insight
4. NEXT STEP: End with one small, optional action they could take

Rules: Max 80 words total. Use words like "notice", "shift", "steady", "grounded". Never use "you should", "fix", "broken", "optimize", "maximize".`;

      let prompt = "";
      if (type === "day") {
        prompt = `Offer a daily cosmic reflection using the context below.

${voiceRules}`;
      } else if (type === "chart") {
        prompt = `Offer prompts for reflecting on chart themes. Use the saved placements if included below.

${voiceRules}`;
      } else {
        prompt = `Offer prompts for reflecting on life patterns. Use only the cosmic context below.

${voiceRules}`;
      }
      
      const response = await apiRequest("POST", "/api/chat/smart", {
        message: `${prompt}\n\n${reflectionContext}`,
        conversationHistory: [],
        cosmicConsent: consent,
      });
      return response.json();
    },
    onSuccess: (data) => {
      setAiReading(data.response);
    },
  });
  
  const handleOpenDialog = () => {
    setBirthDate(birthChart?.birthDate || "");
    setBirthTime(birthChart?.birthTime || "");
    setBirthPlace(birthChart?.birthPlace || "");
    setChartDialogOpen(true);
  };
  
  const handleSystemChange = (system: ZodiacSystem) => {
    setZodiacSystem(system);
    if (birthChart) {
      const placements = calculatePlacements(birthChart.birthDate, birthChart.birthTime, birthChart.birthPlace, system);
      const updatedChart: BirthChart = {
        ...birthChart,
        zodiacSystem: system,
        sunSign: getSunSign(birthChart.birthDate, system),
        placements,
      };
      setBirthChart(updatedChart);
      void persistBirthData(updatedChart, userId);
    }
  };
  
  const moonPhase = getMoonPhase();
  const moonGuidance = getMoonPhaseGuidance(moonPhase);
  const today = new Date().toISOString().split("T")[0];
  const cosmicEvents = getUpcomingCosmicEvents();
  
  const sunSign = birthChart?.birthDate ? getSunSign(birthChart.birthDate, birthChart.zodiacSystem) : null;
  const horoscope = sunSign ? HOROSCOPE_READINGS[sunSign] : null;
  const missingInputs = birthChart ? missingChartAngleNote(birthChart.birthTime, birthChart.birthPlace) : null;

  const handleAddNote = () => {
    if (authLoading || !newNote.trim()) return;
    
    const note: AstrologyNote = {
      id: Date.now().toString(),
      date: today,
      content: newNote.trim(),
      moonPhase,
    };
    
    try {
      setNotes(saveNote(userId, note));
      setNewNote("");
      setNoteError(false);
    } catch {
      setNoteError(true);
    }
  };
  
  const handleSaveBirthChart = () => {
    if (authLoading || !birthDate) return;
    
    const placements = calculatePlacements(birthDate, birthTime, birthPlace, zodiacSystem);
    const chart: BirthChart = {
      birthDate,
      birthTime,
      birthPlace,
      zodiacSystem,
      sunSign: getSunSign(birthDate, zodiacSystem),
      placements,
    };
    
    setBirthChart(chart);
    void persistBirthData(chart, userId);
    setChartDialogOpen(false);
  };

  const [activeTab, setActiveTab] = useState("charts");

  return (
    <div className="flex flex-col h-full bg-background">
      <PageHeader title="Cosmic Insights" />

      <ScrollArea className="flex-1 overflow-auto">
        <main className="p-4 max-w-2xl mx-auto space-y-6 pb-8" data-tour="insights">
          
          {/* Introductory guidance */}
          <Card className="bg-primary/5 border-primary/20">
            <CardContent className="pt-6">
              <div className="flex items-start gap-3">
                <Lightbulb className="h-5 w-5 text-primary mt-0.5" />
                <div className="space-y-1">
                  <h3 className="font-semibold text-sm">Personalized Guidance for Your Wellness Journey</h3>
                  <p className="text-xs text-muted-foreground">
                    Explore patterns, insights, and personalized recommendations to support your growth. 
                    Cosmic Insights and cosmic rhythms are offered as optional tools for deeper self-reflection.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="w-full grid grid-cols-2 sm:grid-cols-4">
              <TabsTrigger value="charts" className="flex-1" data-testid="tab-charts">
                <Star className="mr-1 h-4 w-4" />
                Cosmic Insights
              </TabsTrigger>
              <TabsTrigger value="calendar" className="flex-1" data-testid="tab-calendar" data-tour="calendar">
                <Calendar className="mr-1 h-4 w-4" />
                Cosmic Calendar
              </TabsTrigger>
              <TabsTrigger value="journal" className="flex-1" data-testid="tab-journal">
                <MessageSquareText className="mr-1 h-4 w-4" />
                Reflections
              </TabsTrigger>
              <TabsTrigger value="education" className="flex-1" data-testid="tab-education">
                <Sparkles className="mr-1 h-4 w-4" />
                Learn
              </TabsTrigger>
            </TabsList>
            
            <TabsContent value="charts" className="mt-6 space-y-6">
          {!birthChart ? (
            <Card className="border-dashed">
              <CardContent className="p-6 text-center space-y-4">
                <div className="w-12 h-12 mx-auto bg-violet-500/10 rounded-full flex items-center justify-center">
                  <Star className="w-6 h-6 text-violet-500" />
                </div>
                <div>
                  <h3 className="font-semibold mb-1 text-foreground">Create Your Birth Chart</h3>
                  <p className="text-sm text-muted-foreground">
                    Enter your birth details for personalized horoscope readings
                  </p>
                </div>
                <Button onClick={handleOpenDialog} data-testid="button-create-birth-chart">
                  <Sparkles className="w-4 h-4 mr-2" />
                  Enter Birth Details
                </Button>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Star className="w-4 h-4" />
                    Your Chart
                  </CardTitle>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={handleOpenDialog}
                    data-testid="button-edit-birth-chart"
                  >
                    <Settings2 className="w-4 h-4 mr-1" />
                    Edit
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground">System:</span>
                    <div className="flex gap-1">
                      <Button
                        variant={zodiacSystem === "tropical" ? "default" : "outline"}
                        size="sm"
                        onClick={() => handleSystemChange("tropical")}
                        data-testid="button-tropical"
                      >
                        Western
                      </Button>
                      <Button
                        variant={zodiacSystem === "sidereal" ? "default" : "outline"}
                        size="sm"
                        onClick={() => handleSystemChange("sidereal")}
                        data-testid="button-sidereal"
                      >
                        Vedic
                      </Button>
                    </div>
                  </div>
                </div>
                
                <div className="text-xs text-muted-foreground space-y-1">
                  <p>
                    {zodiacSystem === "tropical" 
                      ? "Western/Tropical: Based on seasons and the vernal equinox"
                      : "Vedic/Sidereal"
                    }
                  </p>
                  <p className="text-muted-foreground/70 italic">
                    {APPROXIMATE_CHART_NOTE}
                  </p>
                  {zodiacSystem === "sidereal" && <p>{APPROXIMATE_SIDEREAL_NOTE}</p>}
                  {missingInputs && <p>{missingInputs}</p>}
                </div>
                
                {birthChart.placements && birthChart.placements.length > 0 && (
                  <BirthChartWheel placements={birthChart.placements} />
                )}
                
                {birthChart.placements && birthChart.placements.length > 0 ? (
                  <Tabs defaultValue="placements" className="w-full">
                    <TabsList className="w-full mb-3">
                      <TabsTrigger value="placements" className="flex-1" data-testid="tab-placements">
                        Placements
                      </TabsTrigger>
                      <TabsTrigger value="aspects" className="flex-1" data-testid="tab-aspects">
                        Aspects
                      </TabsTrigger>
                    </TabsList>
                    
                    <TabsContent value="placements">
                      <div className="grid grid-cols-2 gap-2">
                        {birthChart.placements.map((placement) => (
                          <div 
                            key={placement.planet} 
                            className="flex items-center justify-between p-2 bg-muted/30 rounded-md"
                          >
                            <span className="text-sm font-medium flex items-center gap-1">
                              <span className="opacity-60">{PLANET_SYMBOLS[placement.planet] || ""}</span>
                              {placement.planet}
                            </span>
                            <Badge variant="secondary" className="text-xs">
                              {ZODIAC_SYMBOLS[placement.sign] || ""} {placement.sign} {placement.degree}
                            </Badge>
                          </div>
                        ))}
                      </div>
                    </TabsContent>
                    
                    <TabsContent value="aspects">
                      {(() => {
                        const aspects = calculateAspects(birthChart.placements || []);
                        if (aspects.length === 0) {
                          return (
                            <p className="text-sm text-muted-foreground text-center py-4">
                              No major aspects found
                            </p>
                          );
                        }
                        return (
                          <div className="space-y-2">
                            {aspects.map((aspect, idx) => (
                              <div 
                                key={idx}
                                className="flex items-center justify-between p-2 bg-muted/30 rounded-md"
                              >
                                <span className="text-sm">
                                  {aspect.planet1}
                                  <span 
                                    className="mx-2 text-lg"
                                    style={{ color: ASPECT_COLORS[aspect.type] }}
                                  >
                                    {ASPECT_SYMBOLS[aspect.type]}
                                  </span>
                                  {aspect.planet2}
                                </span>
                                <Badge 
                                  variant="outline" 
                                  className="text-xs capitalize"
                                  style={{ borderColor: ASPECT_COLORS[aspect.type], color: ASPECT_COLORS[aspect.type] }}
                                >
                                  {aspect.type} ({aspect.orb})
                                </Badge>
                              </div>
                            ))}
                            <p className="text-xs text-muted-foreground text-center pt-2">
                              Orbs indicate how exact the aspect is (lower = stronger)
                            </p>
                          </div>
                        );
                      })()}
                    </TabsContent>
                  </Tabs>
                ) : (
                  <div className="flex items-center gap-3">
                    <Badge variant="secondary" className="text-sm">
                      <Sun className="w-3 h-3 mr-1" />
                      {sunSign}
                    </Badge>
                  </div>
                )}
                
                {birthChart.birthTime && (
                  <p className="text-sm text-muted-foreground">
                    Born at {birthChart.birthTime}
                  </p>
                )}
                {birthChart.birthPlace && (
                  <p className="text-sm text-muted-foreground">
                    {birthChart.birthPlace}
                  </p>
                )}
              </CardContent>
            </Card>
          )}
          
          {birthChart?.placements && birthChart.placements.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <MessageSquareText className="w-4 h-4" />
                  AI Cosmic Reading
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant={readingType === "day" ? "default" : "outline"}
                    size="sm"
                    onClick={() => {
                      setReadingType("day");
                      setAiReading(null);
                    }}
                    data-testid="button-reading-day"
                  >
                    Today
                  </Button>
                  <Button
                    variant={readingType === "chart" ? "default" : "outline"}
                    size="sm"
                    onClick={() => {
                      setReadingType("chart");
                      setAiReading(null);
                    }}
                    data-testid="button-reading-chart"
                  >
                    My Chart
                  </Button>
                  <Button
                    variant={readingType === "pattern" ? "default" : "outline"}
                    size="sm"
                    onClick={() => {
                      setReadingType("pattern");
                      setAiReading(null);
                    }}
                    data-testid="button-reading-pattern"
                  >
                    Life Patterns
                  </Button>
                </div>
                
                {aiReading ? (
                  <div className="space-y-3">
                    <p className="text-sm leading-relaxed">{aiReading}</p>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => aiReadingMutation.mutate(readingType)}
                      disabled={aiReadingMutation.isPending}
                      data-testid="button-refresh-reading"
                    >
                      <RefreshCw className={`w-4 h-4 mr-2 ${aiReadingMutation.isPending ? "animate-spin" : ""}`} />
                      Refresh
                    </Button>
                  </div>
                ) : (
                  <Button
                    onClick={() => aiReadingMutation.mutate(readingType)}
                    disabled={aiReadingMutation.isPending}
                    className="w-full"
                    data-testid="button-generate-reading"
                  >
                    {aiReadingMutation.isPending ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Reading the stars...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4 mr-2" />
                        Generate {readingType === "day" ? "Daily" : readingType === "chart" ? "Chart" : "Pattern"} Reading
                      </>
                    )}
                  </Button>
                )}
              </CardContent>
            </Card>
          )}
          
          {birthChart?.birthDate && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Sparkles className="w-4 h-4" />
                  Numerology
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {(() => {
                  const lifePathNumber = calculateLifePathNumber(birthChart.birthDate);
                  const meaning = LIFE_PATH_MEANINGS[lifePathNumber];
                  
                  if (!meaning) return null;
                  
                  return (
                    <>
                      <div className="flex items-center gap-4">
                        <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                          <span className="text-2xl font-display font-bold text-primary">{lifePathNumber}</span>
                        </div>
                        <div>
                          <h3 className="font-semibold text-foreground">{meaning.title}</h3>
                          <p className="text-sm text-muted-foreground">Life Path Number</p>
                        </div>
                      </div>
                      
                      <p className="text-sm leading-relaxed">{meaning.description}</p>
                      
                      <div className="space-y-2">
                        <p className="text-xs font-medium text-muted-foreground">Core Traits</p>
                        <div className="flex flex-wrap gap-1">
                          {meaning.traits.map(trait => (
                            <Badge key={trait} variant="secondary" className="text-xs">
                              {trait}
                            </Badge>
                          ))}
                        </div>
                      </div>
                      
                      <div className="space-y-2">
                        <p className="text-xs font-medium text-muted-foreground">Growth Areas</p>
                        <div className="flex flex-wrap gap-1">
                          {meaning.challenges.map(challenge => (
                            <Badge key={challenge} variant="outline" className="text-xs">
                              {challenge}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    </>
                  );
                })()}
              </CardContent>
            </Card>
          )}
          
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base font-medium">
                <Moon className="h-4 w-4" />
                Estimated Moon Phase
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-display" data-testid="text-moon-phase">{moonPhase}</p>
              <p className="text-sm text-muted-foreground mt-2">
                {moonGuidance}
              </p>
            </CardContent>
          </Card>
          
          {horoscope && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-primary" />
                <h2 className="font-semibold text-foreground">{sunSign} Horoscope</h2>
              </div>
              
              <Tabs defaultValue="daily" className="w-full">
                <TabsList className="w-full">
                  <TabsTrigger value="daily" className="flex-1" data-testid="tab-daily-horoscope">
                    Today
                  </TabsTrigger>
                  <TabsTrigger value="weekly" className="flex-1" data-testid="tab-weekly-horoscope">
                    This Week
                  </TabsTrigger>
                  <TabsTrigger value="monthly" className="flex-1" data-testid="tab-monthly-horoscope">
                    This Month
                  </TabsTrigger>
                </TabsList>
                
                <TabsContent value="daily" className="mt-3">
                  <Card>
                    <CardContent className="p-4">
                      <p className="text-sm leading-relaxed">{horoscope.daily}</p>
                    </CardContent>
                  </Card>
                </TabsContent>
                
                <TabsContent value="weekly" className="mt-3">
                  <Card>
                    <CardContent className="p-4">
                      <p className="text-sm leading-relaxed">{horoscope.weekly}</p>
                    </CardContent>
                  </Card>
                </TabsContent>
                
                <TabsContent value="monthly" className="mt-3">
                  <Card>
                    <CardContent className="p-4">
                      <p className="text-sm leading-relaxed">{horoscope.monthly}</p>
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
            </div>
          )}
            </TabsContent>
            
            <TabsContent value="calendar" className="mt-6 space-y-6">
              <CosmicCalendarView />
            </TabsContent>
            
            <TabsContent value="journal" className="mt-6 space-y-6">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base font-medium">
                <Star className="h-4 w-4" />
                Cosmic Journal
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Record your cosmic observations, synchronicities, and intuitive hits
              </p>
              <Textarea
                placeholder="What are you noticing today? Any cosmic vibes, synchronicities, or intuitive hits..."
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                className="resize-none"
                rows={3}
                data-testid="input-astrology-note"
              />
              <Button 
                onClick={handleAddNote} 
                disabled={authLoading || !newNote.trim()}
                data-testid="button-add-note"
              >
                Save Note
              </Button>
              {noteError && <p role="alert" className="text-sm text-destructive">Could not save this note on your device. Try again.</p>}
            </CardContent>
          </Card>

          {notes.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Sun className="h-4 w-4" />
                Past Notes
              </h2>
              {notes.map((note) => (
                <Card key={note.id} className="bg-muted/30">
                  <CardContent className="pt-4">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
                      <span>{formatDate(note.date)}</span>
                      {note.moonPhase && (
                        <>
                          <span>·</span>
                          <span>{note.moonPhase}</span>
                        </>
                      )}
                    </div>
                    <p className="text-sm" data-testid={`text-note-${note.id}`}>{note.content}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
            </TabsContent>
            
            <TabsContent value="education" className="mt-6 space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-violet-500" />
                    Learn Cosmic Insights
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-3">
                    <div className="p-4 bg-primary/5 rounded-lg">
                      <h3 className="font-semibold mb-2 text-foreground">Understanding Your Birth Chart</h3>
                      <p className="text-sm text-muted-foreground">
                        Your birth chart is a snapshot of the sky at the exact moment you were born. 
                        It reveals the positions of the Sun, Moon, and planets across the 12 zodiac signs.
                      </p>
                    </div>
                    
                    <div className="p-4 bg-accent/5 rounded-lg">
                      <h3 className="font-semibold mb-2 text-foreground">The Big Three</h3>
                      <ul className="text-sm text-muted-foreground space-y-2">
                        <li><strong>Sun Sign:</strong> Your core identity and ego</li>
                        <li><strong>Moon Sign:</strong> Your emotional nature and inner self</li>
                        <li><strong>Rising Sign (Ascendant):</strong> How you appear to others</li>
                      </ul>
                    </div>
                    
                    <div className="p-4 bg-violet-500/5 rounded-lg">
                      <h3 className="font-semibold mb-2 text-foreground">Moon Phases</h3>
                      <p className="text-sm text-muted-foreground mb-2">
                        The Moon cycles through phases approximately every 29.5 days, each carrying different energy:
                      </p>
                      <ul className="text-sm text-muted-foreground space-y-1">
                        <li>• <strong>New Moon:</strong> New beginnings, intention setting</li>
                        <li>• <strong>Waxing:</strong> Growth, building momentum</li>
                        <li>• <strong>Full Moon:</strong> Culmination, release, clarity</li>
                        <li>• <strong>Waning:</strong> Reflection, letting go</li>
                      </ul>
                    </div>
                    
                    <div className="p-4 bg-amber-500/5 rounded-lg">
                      <h3 className="font-semibold mb-2 text-foreground">Planetary Influences</h3>
                      <p className="text-sm text-muted-foreground mb-2">
                        Each planet governs different aspects of life:
                      </p>
                      <ul className="text-sm text-muted-foreground space-y-1">
                        <li>• <strong>Mercury:</strong> Communication, thinking</li>
                        <li>• <strong>Venus:</strong> Love, beauty, values</li>
                        <li>• <strong>Mars:</strong> Action, drive, passion</li>
                        <li>• <strong>Jupiter:</strong> Expansion, luck, growth</li>
                        <li>• <strong>Saturn:</strong> Structure, discipline, lessons</li>
                      </ul>
                    </div>
                    
                    <div className="p-4 border rounded-lg">
                      <h3 className="font-semibold mb-2">Getting Started</h3>
                      <p className="text-sm text-muted-foreground">
                        Create your birth chart in the Charts tab to explore your personal cosmic blueprint. 
                        Track the moon phases in the Calendar tab and journal your observations to deepen your practice.
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </main>
      </ScrollArea>
      
      <Dialog open={chartDialogOpen} onOpenChange={setChartDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Birth Chart Details</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="birthDate">Birth Date</Label>
              <Input
                id="birthDate"
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                data-testid="input-birth-date"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="birthTime">Birth Time (leave blank if unknown)</Label>
              <Input
                id="birthTime"
                type="time"
                value={birthTime}
                onChange={(e) => setBirthTime(e.target.value)}
                data-testid="input-birth-time"
              />
              <p className="text-xs text-muted-foreground">
                Enter a known time and place to include approximate birth angles.
              </p>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="birthPlace">Birth Place (leave blank if unknown)</Label>
              <Input
                id="birthPlace"
                type="text"
                value={birthPlace}
                onChange={(e) => setBirthPlace(e.target.value)}
                placeholder="City, Country"
                data-testid="input-birth-place"
              />
            </div>
            
            <Button 
              onClick={handleSaveBirthChart} 
              disabled={authLoading || !birthDate}
              className="w-full"
              data-testid="button-save-birth-chart"
            >
              Save Birth Chart
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
