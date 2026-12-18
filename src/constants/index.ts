import {
  portfolioContent,
  type Skill,
  type SocialLink,
  type Experience,
  type Project,
  type Blog,
} from '@/lib/portfolio-content'

export type { Skill, SocialLink, Experience, Project, Blog }

export const skills: Skill[] = portfolioContent.skills
export const socialLinks: SocialLink[] = portfolioContent.socialLinks
export const experienceData: Experience[] = portfolioContent.experience
export const projectsData: Project[] = portfolioContent.projects
export const blogsData: Blog[] = portfolioContent.blogs
