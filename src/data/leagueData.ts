
import type {
  GameInfo,
  Referee
} from "../types/ai";

// ==========================================
// SAMPLE WEEKEND GAME SCHEDULE
// ==========================================

export const sampleGames: GameInfo[] = [
  {
    id: 701,
    date: "Oct 28, 2025",
    time: "4 PM",
    court: 3,
    teams: "Team A vs Team B",
    division: "U12 Boys",
    minimumCertificationLevel: 5,
    assignedRefereeId: null,
    durationMinutes: 60
  },
  {
    id: 702,
    date: "Oct 28, 2025",
    time: "4 PM",
    court: 1,
    teams: "Team C vs Team D",
    division: "U12 Boys",
    minimumCertificationLevel: 5,
    assignedRefereeId: null,
    durationMinutes: 60
  },
  {
    id: 703,
    date: "Oct 28, 2025",
    time: "6 PM",
    court: 5,
    teams: "Team B vs Team D",
    division: "U12 Boys",
    minimumCertificationLevel: 5,
    assignedRefereeId: null,
    durationMinutes: 60
  },
  {
    id: 704,
    date: "Oct 28, 2025",
    time: "6 PM",
    court: 3,
    teams: "Team A vs Team C",
    division: "U12 Boys",
    minimumCertificationLevel: 5,
    assignedRefereeId: null,
    durationMinutes: 60
  }
];

// ==========================================
// SAMPLE REFEREE DATABASE
// ==========================================

export const sampleReferees: Referee[] = [
  {
    id: "REF-001",
    name: "Michael Smith",
    certificationLevel: 6,
    availableGameIds: [703],
    assignedGameIds: [],
    active: true
  },
  {
    id: "REF-002",
    name: "David Jones",
    certificationLevel: 5,
    availableGameIds: [703],
    assignedGameIds: [],
    active: true
  },
  {
    id: "REF-003",
    name: "Steven Marks",
    certificationLevel: null,
    availableGameIds: [703],
    assignedGameIds: [],
    active: true
  },
  {
    id: "REF-004",
    name: "Rob Young",
    certificationLevel: 4,
    availableGameIds: [703],
    assignedGameIds: [],
    active: true
  }
];
