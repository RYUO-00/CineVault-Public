import type { Title } from "./media";

// A small starter shelf of real titles. Live rankings and search are fetched from TMDB.
export type Featured = Title & { runtime: number | null; tagline: string; still: string };
export const featured: Featured[] = [
  { id: 693134, type: "movie", title: "Dune: Part Two", originalTitle: "Dune: Part Two", date: "2024-02-27",
    overview: "Paul Atreides joins Chani and the Fremen on a journey of revenge, facing a choice between love and the fate of the universe.",
    poster: "/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg", backdrop: "/eZ239CUp1d6OryZEBPnO2n87gMG.jpg", score: null,
    genres: [878, 12], language: "en", runtime: 167, tagline: "The second chapter of Denis Villeneuve’s desert epic.", still: "dune-part-two" },
  { id: 157336, type: "movie", title: "Interstellar", originalTitle: "Interstellar", date: "2014-11-05",
    overview: "With Earth’s future in doubt, a team of explorers travels beyond the solar system in search of a new home.",
    poster: "/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg", backdrop: "/xJHokMbljvjADYdit5fK5VQsXEG.jpg", score: null,
    genres: [878, 12, 18], language: "en", runtime: 169, tagline: "A journey beyond the limits of our world.", still: "interstellar" },
  { id: 100088, type: "tv", title: "The Last of Us", originalTitle: "The Last of Us", date: "2023-01-15",
    overview: "A hardened survivor escorts a teenager across a country transformed by a devastating outbreak.",
    poster: "/dmo6TYuuJgaYinXBPjrgG9mB5od.jpg", backdrop: "/lY2DhbA7Hy44fAKddr06UrXWWaQ.jpg", score: null,
    genres: [18, 10759], language: "en", runtime: null, tagline: "A long road through a changed world.", still: "the-last-of-us" },
];
const entry = (id: number, type: Title["type"], title: string, date: string, poster: string, genres: number[], language = "en"): Title =>
  ({ id, type, title, originalTitle: title, date, poster, genres, language, overview: "", backdrop: null, score: null });
export const curated = [
  entry(872585, "movie", "Oppenheimer", "2023-07-19", "/ptpr0kGAckfQkJeJIt8st5dglvd.jpg", [18, 36]),
  entry(105248, "tv", "Severance", "2022-02-18", "/pPHpeI2X1qEd1CS1SeyrdhZ4qnT.jpg", [18, 9648, 10765]),
  entry(68718, "movie", "Django Unchained", "2012-12-25", "/7oWY8VDWW7thTzWh3OKYRkWUlD5.jpg", [18, 37]),
  entry(106379, "tv", "Fallout", "2024-04-10", "/AnsSKR9LuK0T9bAOcPVA3PUvyWj.jpg", [10759, 10765]),
  entry(496243, "movie", "Parasite", "2019-05-30", "/7IiTTgloJzvGI1TAYymCfbfl3vT.jpg", [35, 18, 53], "ko"),
  entry(1396, "tv", "Breaking Bad", "2008-01-20", "/ztkUQFLlC19CCMYHW9o1zWhJRNq.jpg", [18, 80]),
  entry(414906, "movie", "The Batman", "2022-03-01", "/74xTEgt7R36Fpooo50r9T25onhq.jpg", [80, 9648, 53]),
  entry(129, "movie", "Spirited Away", "2001-07-20", "/39wmItIWsg5sZMyRUHLkWBcuVCM.jpg", [16, 14, 10751], "ja"),
  entry(424, "movie", "Schindler’s List", "1993-12-15", "/sF1U4EUQS8YHUYjNl3pMGNIQyr0.jpg", [18, 36, 10752]),
  entry(635302, "movie", "Demon Slayer: Mugen Train", "2020-10-16", "/h8Rb9gBr48ODIwYUttZNYeMWeUU.jpg", [16, 28, 14], "ja"),
  entry(106646, "movie", "The Wolf of Wall Street", "2013-12-25", "/34m2tygAYBGqA9MXKhRDtzYd4MR.jpg", [80, 18, 35]),
  entry(98566, "tv", "Arcane", "2021-11-06", "/fqldf2t8ztc9aiwn3k6mlX3tvRT.jpg", [16, 10759, 10765]),
  ...featured,
];
