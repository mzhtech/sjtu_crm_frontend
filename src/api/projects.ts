import { http } from '@/utils/request'

export type ProjectStatus =
  | 'DEMAND_SUBMITTED'
  | 'COMMUNICATING'
  | 'APPROVAL_PENDING'
  | 'APPROVED'
  | 'ACTIVE'
  | 'COMPLETED'
  | 'SUSPENDED'
  | 'ARCHIVED'

export type StageType = 'TIMELINE' | 'MILESTONE' | 'ACCEPTANCE'
export type StageStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'DONE' | 'DELAYED'
export type OutputType = 'PAPER' | 'PATENT' | 'SOFTWARE_COPYRIGHT' | 'TECHNICAL_REPORT' | 'SYSTEM' | 'OTHER'
export type OutputStatus = 'PLANNED' | 'IN_PROGRESS' | 'DELIVERED' | 'ACCEPTED'
export type AttachmentCategory = 'PROJECT' | 'DAILY_REPORT' | 'WEEKLY_REPORT' | 'OUTPUT'

export interface PageResponse<T> {
  content: T[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

export interface Member {
  id?: number
  name: string
  role?: string
  department?: string
  email?: string
  phone?: string
  workloadPersonMonths?: number
  joinedDate?: string
  active?: boolean
}

export interface Stage {
  id?: number
  name: string
  type: StageType
  status: StageStatus
  plannedDate?: string
  completedDate?: string
  sortOrder?: number
  remark?: string
}

export interface Output {
  id?: number
  type: OutputType
  status: OutputStatus
  title: string
  ownerName?: string
  plannedDate?: string
  completedDate?: string
  description?: string
}

export interface DailyReport {
  id?: number
  reportDate: string
  createdBy?: string
  workHours?: number
  content?: string
  risk?: string
  nextPlan?: string
  createdAt?: string
}

export interface WeeklyReport {
  id?: number
  weekStart: string
  weekEnd: string
  createdBy?: string
  completionPercent?: number
  summary?: string
  risk?: string
  nextWeekPlan?: string
  createdAt?: string
}

export interface Project {
  id?: number
  name: string
  projectCode?: string
  status: ProjectStatus
  category?: string
  level?: string
  source?: string
  type?: string
  demandUnit?: string
  demandContactName?: string
  demandContactPhone?: string
  executionDepartment?: string
  principalName?: string
  principalDepartment?: string
  principalEmail?: string
  principalPhone?: string
  budgetAmount?: number
  expectedPersonMonths?: number
  usedPersonMonths?: number
  startDate?: string
  endDate?: string
  actualEndDate?: string
  progressPercent?: number
  tags?: string
  researchDirection?: string
  researchBackground?: string
  summary?: string
  memberCount?: number
  stageCount?: number
  outputCount?: number
  createdAt?: string
  updatedAt?: string
  members?: Member[]
  stages?: Stage[]
  outputs?: Output[]
  dailyReports?: DailyReport[]
  weeklyReports?: WeeklyReport[]
}

export type ProjectRequest = Omit<Project, 'id' | 'createdAt' | 'updatedAt' | 'memberCount' | 'stageCount' | 'outputCount' | 'members' | 'stages' | 'outputs' | 'dailyReports' | 'weeklyReports'>

export interface ProjectStats {
  totalProjects: number
  statusCounts: Record<ProjectStatus, number>
  plannedBudgetAmount: number
  usedBudgetAmount: number
  expectedPersonMonths: number
  usedPersonMonths: number
  overdueStageCount: number
  outputCount: number
}

export interface Attachment {
  id: number
  category: AttachmentCategory
  relatedType?: string
  relatedId?: number
  originalName: string
  contentType?: string
  sizeBytes: number
  downloadUrl: string
  createdAt: string
}

export interface ProjectQuery {
  keyword?: string
  status?: ProjectStatus
  page?: number
  size?: number
  sort?: string
}

export const projectApi = {
  list(params: ProjectQuery = {}) {
    return http.get<PageResponse<Project>>('/projects', { params })
  },
  stats() {
    return http.get<ProjectStats>('/projects/stats')
  },
  detail(id: number) {
    return http.get<Project>(`/projects/${id}`)
  },
  create(data: ProjectRequest) {
    return http.post<Project, ProjectRequest>('/projects', data)
  },
  update(id: number, data: ProjectRequest) {
    return http.put<Project, ProjectRequest>(`/projects/${id}`, data)
  },
  remove(id: number) {
    return http.delete<void>(`/projects/${id}`)
  },
  createMember(projectId: number, data: Member) {
    return http.post<Member, Member>(`/projects/${projectId}/members`, data)
  },
  updateMember(projectId: number, memberId: number, data: Member) {
    return http.put<Member, Member>(`/projects/${projectId}/members/${memberId}`, data)
  },
  deleteMember(projectId: number, memberId: number) {
    return http.delete<void>(`/projects/${projectId}/members/${memberId}`)
  },
  createStage(projectId: number, data: Stage) {
    return http.post<Stage, Stage>(`/projects/${projectId}/stages`, data)
  },
  updateStage(projectId: number, stageId: number, data: Stage) {
    return http.put<Stage, Stage>(`/projects/${projectId}/stages/${stageId}`, data)
  },
  deleteStage(projectId: number, stageId: number) {
    return http.delete<void>(`/projects/${projectId}/stages/${stageId}`)
  },
  createOutput(projectId: number, data: Output) {
    return http.post<Output, Output>(`/projects/${projectId}/outputs`, data)
  },
  updateOutput(projectId: number, outputId: number, data: Output) {
    return http.put<Output, Output>(`/projects/${projectId}/outputs/${outputId}`, data)
  },
  deleteOutput(projectId: number, outputId: number) {
    return http.delete<void>(`/projects/${projectId}/outputs/${outputId}`)
  },
  createDaily(projectId: number, data: DailyReport) {
    return http.post<DailyReport, DailyReport>(`/projects/${projectId}/daily-reports`, data)
  },
  updateDaily(projectId: number, reportId: number, data: DailyReport) {
    return http.put<DailyReport, DailyReport>(`/projects/${projectId}/daily-reports/${reportId}`, data)
  },
  deleteDaily(projectId: number, reportId: number) {
    return http.delete<void>(`/projects/${projectId}/daily-reports/${reportId}`)
  },
  createWeekly(projectId: number, data: WeeklyReport) {
    return http.post<WeeklyReport, WeeklyReport>(`/projects/${projectId}/weekly-reports`, data)
  },
  updateWeekly(projectId: number, reportId: number, data: WeeklyReport) {
    return http.put<WeeklyReport, WeeklyReport>(`/projects/${projectId}/weekly-reports/${reportId}`, data)
  },
  deleteWeekly(projectId: number, reportId: number) {
    return http.delete<void>(`/projects/${projectId}/weekly-reports/${reportId}`)
  },
  listAttachments(projectId: number, category?: AttachmentCategory) {
    return http.get<Attachment[]>(`/projects/${projectId}/attachments`, { params: { category } })
  },
  uploadAttachment(projectId: number, file: File, category: AttachmentCategory) {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('category', category)
    return http.post<Attachment, FormData>(`/projects/${projectId}/attachments`, formData)
  },
  deleteAttachment(projectId: number, attachmentId: number) {
    return http.delete<void>(`/projects/${projectId}/attachments/${attachmentId}`)
  },
}
