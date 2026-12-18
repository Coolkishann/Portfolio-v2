import rawContent from '@/content/portfolio.json'

export type SkillCategory =
  | 'ai'
  | 'design'
  | 'frontend'
  | 'backend'
  | 'database'
  | 'devops'
  | 'other'

export interface Skill {
  skill_name: string
  Image: string
  width: number
  height: number
  category: SkillCategory
}

export interface SocialLink {
  name: string
  href: string
  label: string
}

export interface Experience {
  id: number
  role: string
  company: string
  location: string
  date: string
  logo?: string
  description: string
  achievements: string[]
  tags: string[]
}

export type ProjectCategory = 'fullstack' | 'frontend'

export interface Project {
  title: string
  image: string
  description: string
  date: string
  problem: string
  approach: string
  infra: string
  challenge: string
  outcome: string
  github: string
  live: string
  tags: string[]
  category?: ProjectCategory
  featured?: boolean
}

export interface Blog {
  id: number
  title: string
  excerpt: string
  content: string
  date: string
}

export interface HeroContent {
  name: string
  title: string
  description: string
  location: string
  avatar: string
  ctaTouch: string
  ctaResume: string
  resumeUrl: string
  resumeFilename: string
  powerOn: string
  powerOff: string
}

export interface ContactContent {
  heading: string
  subtitle: string
  email: string
  emailNote: string
  phone: string
  phoneNote: string
  location: string
  locationNote: string
  availabilityText: string
  available: boolean
}

export interface PortfolioContent {
  hero: HeroContent
  contact: ContactContent
  socialLinks: SocialLink[]
  techStack: string[]
  skills: Skill[]
  experience: Experience[]
  projects: Project[]
  blogs: Blog[]
}

export const portfolioContent = rawContent as PortfolioContent
