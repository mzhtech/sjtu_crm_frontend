<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  ArrowLeft,
  Calendar,
  Delete,
  Document,
  Edit,
  Files,
  FolderOpened,
  Plus,
  Refresh,
  Search,
  UploadFilled,
  User,
} from '@element-plus/icons-vue'
import {
  projectApi,
  type Attachment,
  type AttachmentCategory,
  type DailyReport,
  type Member,
  type Output,
  type OutputStatus,
  type OutputType,
  type Project,
  type ProjectRequest,
  type ProjectStats,
  type ProjectStatus,
  type Stage,
  type StageStatus,
  type StageType,
  type WeeklyReport,
} from '@/api/projects'

type StageKey = 'pending' | 'approved' | 'developing' | 'closed'
type DetailTab = 'basic' | 'daily' | 'weekly' | 'stage' | 'output'

interface StageGroup {
  key: StageKey
  label: string
  statuses: ProjectStatus[]
  color: string
  description: string
}

const stageGroups: StageGroup[] = [
  {
    key: 'pending',
    label: '审批中',
    statuses: ['DEMAND_SUBMITTED', 'COMMUNICATING', 'APPROVAL_PENDING'],
    color: '#e67700',
    description: '需求提交、沟通和审批流转中的项目',
  },
  {
    key: 'approved',
    label: '已立项',
    statuses: ['APPROVED'],
    color: '#3b5bdb',
    description: '完成审批并进入启动准备',
  },
  {
    key: 'developing',
    label: '开发中',
    statuses: ['ACTIVE', 'SUSPENDED'],
    color: '#7950f2',
    description: '正在实施或临时挂起的项目',
  },
  {
    key: 'closed',
    label: '已结项',
    statuses: ['COMPLETED', 'ARCHIVED'],
    color: '#2f9e44',
    description: '已验收、归档的项目',
  },
]

const statusOptions: Array<{ value: ProjectStatus; label: string }> = [
  { value: 'DEMAND_SUBMITTED', label: '需求提交' },
  { value: 'COMMUNICATING', label: '沟通中' },
  { value: 'APPROVAL_PENDING', label: '审批中' },
  { value: 'APPROVED', label: '已立项' },
  { value: 'ACTIVE', label: '开发中' },
  { value: 'SUSPENDED', label: '已挂起' },
  { value: 'COMPLETED', label: '已结项' },
  { value: 'ARCHIVED', label: '已归档' },
]

const stageStatusOptions: Array<{ value: StageStatus; label: string }> = [
  { value: 'NOT_STARTED', label: '未开始' },
  { value: 'IN_PROGRESS', label: '进行中' },
  { value: 'DONE', label: '已完成' },
  { value: 'DELAYED', label: '已延期' },
]

const stageTypeOptions: Array<{ value: StageType; label: string }> = [
  { value: 'TIMELINE', label: '项目进展' },
  { value: 'MILESTONE', label: '里程碑' },
  { value: 'ACCEPTANCE', label: '验收目标' },
]

const outputTypeOptions: Array<{ value: OutputType; label: string }> = [
  { value: 'PAPER', label: '论文' },
  { value: 'PATENT', label: '专利' },
  { value: 'SOFTWARE_COPYRIGHT', label: '软著' },
  { value: 'TECHNICAL_REPORT', label: '技术报告' },
  { value: 'SYSTEM', label: '系统' },
  { value: 'OTHER', label: '其他' },
]

const outputStatusOptions: Array<{ value: OutputStatus; label: string }> = [
  { value: 'PLANNED', label: '计划中' },
  { value: 'IN_PROGRESS', label: '进行中' },
  { value: 'DELIVERED', label: '已交付' },
  { value: 'ACCEPTED', label: '已验收' },
]

const projects = ref<Project[]>([])
const stats = ref<ProjectStats | null>(null)
const selectedProject = ref<Project | null>(null)
const attachments = ref<Attachment[]>([])
const loading = ref(false)
const saving = ref(false)
const view = ref<'board' | 'detail'>('board')
const activeTab = ref<DetailTab>('basic')
const activeMetric = ref<StageKey | null>(null)
const personMonthRange = ref<[number, number]>([0, 30])

const filters = reactive({
  keyword: '',
  demandUnit: 'all',
  owner: 'all',
  statusGroup: 'all' as StageKey | 'all',
  year: 'all',
  month: 'all',
  dailyDate: '',
})

const projectDialogVisible = ref(false)
const editingProjectId = ref<number | null>(null)
const projectForm = reactive<ProjectRequest>(blankProject())

const memberDialogVisible = ref(false)
const editingMemberId = ref<number | null>(null)
const memberForm = reactive<Member>(blankMember())

const stageDialogVisible = ref(false)
const editingStageId = ref<number | null>(null)
const stageForm = reactive<Stage>(blankStage())

const outputDialogVisible = ref(false)
const editingOutputId = ref<number | null>(null)
const outputForm = reactive<Output>(blankOutput())

const dailyDialogVisible = ref(false)
const editingDailyId = ref<number | null>(null)
const dailyForm = reactive<DailyReport>(blankDaily())

const weeklyDialogVisible = ref(false)
const editingWeeklyId = ref<number | null>(null)
const weeklyForm = reactive<WeeklyReport>(blankWeekly())

onMounted(() => {
  void loadProjects()
})

const demandUnits = computed(() => uniqueSorted(projects.value.map((item) => item.demandUnit)))
const owners = computed(() => uniqueSorted(projects.value.map((item) => item.principalName)))
const years = computed(() => {
  const rawYears = projects.value.flatMap((item) => [item.startDate, item.endDate, item.actualEndDate])
  return uniqueSorted(rawYears.map((value) => value?.slice(0, 4))).sort((a, b) => Number(b) - Number(a))
})

const effectiveStageGroup = computed<StageKey | 'all'>(() => activeMetric.value ?? filters.statusGroup)

const filteredProjects = computed(() => {
  const keyword = filters.keyword.trim().toLowerCase()
  const [minPm, maxPm] = personMonthRange.value
  return projects.value.filter((project) => {
    const text = [
      project.name,
      project.projectCode,
      project.demandUnit,
      project.principalName,
      project.executionDepartment,
      project.tags,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
    const groupKey = effectiveStageGroup.value
    const stageMatched = groupKey === 'all' || getStageGroup(groupKey).statuses.includes(project.status)
    const yearMatched =
      filters.year === 'all' ||
      [project.startDate, project.endDate, project.actualEndDate].some((date) => date?.startsWith(filters.year))
    const monthMatched =
      filters.month === 'all' ||
      [project.startDate, project.endDate, project.actualEndDate].some((date) => date?.slice(5, 7) === filters.month)
    const personMonths = Number(project.expectedPersonMonths ?? 0)

    return (
      (!keyword || text.includes(keyword)) &&
      stageMatched &&
      (filters.demandUnit === 'all' || project.demandUnit === filters.demandUnit) &&
      (filters.owner === 'all' || project.principalName === filters.owner) &&
      yearMatched &&
      monthMatched &&
      personMonths >= minPm &&
      personMonths <= maxPm
    )
  })
})

const currentProjectId = computed(() => selectedProject.value?.id)
const selectedStages = computed(() => selectedProject.value?.stages ?? [])
const selectedMembers = computed(() => selectedProject.value?.members ?? [])
const selectedOutputs = computed(() => selectedProject.value?.outputs ?? [])
const selectedDailyReports = computed(() => {
  const reports = selectedProject.value?.dailyReports ?? []
  if (!filters.dailyDate) {
    return reports
  }
  return reports.filter((item) => item.reportDate === filters.dailyDate)
})
const selectedWeeklyReports = computed(() => selectedProject.value?.weeklyReports ?? [])
const milestones = computed(() => selectedStages.value.filter((stage) => stage.type === 'MILESTONE'))
const acceptanceGoals = computed(() => selectedStages.value.filter((stage) => stage.type === 'ACCEPTANCE'))
const timelineStages = computed(() => selectedStages.value.filter((stage) => stage.type === 'TIMELINE'))
const completionRate = computed(() => {
  const stages = selectedStages.value
  if (!stages.length) {
    return selectedProject.value?.progressPercent ?? 0
  }
  const done = stages.filter((stage) => stage.status === 'DONE').length
  return Math.round((done / stages.length) * 100)
})
const plannedBudget = computed(() => Number(stats.value?.plannedBudgetAmount ?? 0))
const usedBudget = computed(() => Number(stats.value?.usedBudgetAmount ?? 0))
const usedBudgetPercent = computed(() => {
  if (!plannedBudget.value) {
    return 0
  }
  return Math.min(100, Math.round((usedBudget.value / plannedBudget.value) * 100))
})

async function loadProjects() {
  loading.value = true
  try {
    const [page, statData] = await Promise.all([
      projectApi.list({ size: 200, sort: 'updatedAt,desc' }),
      projectApi.stats(),
    ])
    projects.value = page.content
    stats.value = statData
  } finally {
    loading.value = false
  }
}

async function openProject(project: Project) {
  if (!project.id) {
    return
  }
  selectedProject.value = await projectApi.detail(project.id)
  await loadAttachments()
  activeTab.value = 'basic'
  view.value = 'detail'
}

function backToBoard() {
  view.value = 'board'
  activeTab.value = 'basic'
}

function resetFilters() {
  filters.keyword = ''
  filters.demandUnit = 'all'
  filters.owner = 'all'
  filters.statusGroup = 'all'
  filters.year = 'all'
  filters.month = 'all'
  filters.dailyDate = ''
  activeMetric.value = null
  personMonthRange.value = [0, 30]
}

function blankProject(): ProjectRequest {
  return {
    name: '',
    projectCode: '',
    status: 'DEMAND_SUBMITTED',
    category: 'AI 使能服务',
    level: '院级',
    source: '交我办',
    type: '开发项目',
    demandUnit: '',
    demandContactName: '',
    demandContactPhone: '',
    executionDepartment: '数据业务部',
    principalName: '',
    principalDepartment: '',
    principalEmail: '',
    principalPhone: '',
    budgetAmount: 0,
    expectedPersonMonths: 0,
    usedPersonMonths: 0,
    startDate: '',
    endDate: '',
    actualEndDate: '',
    progressPercent: 0,
    tags: '',
    researchDirection: '',
    researchBackground: '',
    summary: '',
  }
}

function blankMember(): Member {
  return {
    name: '',
    role: '',
    department: '',
    email: '',
    phone: '',
    workloadPersonMonths: 0,
    joinedDate: '',
    active: true,
  }
}

function blankStage(): Stage {
  return {
    name: '',
    type: 'MILESTONE',
    status: 'NOT_STARTED',
    plannedDate: '',
    completedDate: '',
    sortOrder: 1,
    remark: '',
  }
}

function blankOutput(): Output {
  return {
    type: 'TECHNICAL_REPORT',
    status: 'PLANNED',
    title: '',
    ownerName: '',
    plannedDate: '',
    completedDate: '',
    description: '',
  }
}

function blankDaily(): DailyReport {
  return {
    reportDate: todayText(),
    createdBy: '',
    workHours: 8,
    content: '',
    risk: '',
    nextPlan: '',
  }
}

function blankWeekly(): WeeklyReport {
  const today = new Date()
  const day = today.getDay() || 7
  const monday = new Date(today)
  monday.setDate(today.getDate() - day + 1)
  const sunday = new Date(monday)
  sunday.setDate(monday.getDate() + 6)
  return {
    weekStart: dateText(monday),
    weekEnd: dateText(sunday),
    createdBy: '',
    completionPercent: selectedProject.value?.progressPercent ?? 0,
    summary: '',
    risk: '',
    nextWeekPlan: '',
  }
}

function openCreateProject() {
  editingProjectId.value = null
  replaceReactive(projectForm, blankProject())
  projectDialogVisible.value = true
}

function openEditProject() {
  const project = selectedProject.value
  if (!project?.id) {
    return
  }
  editingProjectId.value = project.id
  replaceReactive(projectForm, {
    ...blankProject(),
    ...pickProjectRequest(project),
  })
  projectDialogVisible.value = true
}

async function saveProject() {
  if (!projectForm.name.trim()) {
    ElMessage.warning('项目名称不能为空')
    return
  }
  if (Number(projectForm.progressPercent ?? 0) < 0 || Number(projectForm.progressPercent ?? 0) > 100) {
    ElMessage.warning('项目进度必须在 0 到 100 之间')
    return
  }

  saving.value = true
  try {
    const payload = normalizeProjectRequest(projectForm)
    const saved = editingProjectId.value
      ? await projectApi.update(editingProjectId.value, payload)
      : await projectApi.create(payload)
    projectDialogVisible.value = false
    ElMessage.success(editingProjectId.value ? '项目已更新' : '项目已创建')
    await loadProjects()
    if (saved.id) {
      await openProject(saved)
    }
  } finally {
    saving.value = false
  }
}

async function removeSelectedProject() {
  const project = selectedProject.value
  if (!project?.id) {
    return
  }
  await ElMessageBox.confirm(`确认删除项目「${project.name}」？此操作会删除其阶段、日报、周报、产出和附件。`, '删除项目', {
    type: 'warning',
  })
  await projectApi.remove(project.id)
  ElMessage.success('项目已删除')
  selectedProject.value = null
  attachments.value = []
  view.value = 'board'
  await loadProjects()
}

function openMemberDialog(member?: Member) {
  editingMemberId.value = member?.id ?? null
  replaceReactive(memberForm, { ...blankMember(), ...member })
  memberDialogVisible.value = true
}

async function saveMember() {
  const projectId = currentProjectId.value
  if (!projectId || !memberForm.name.trim()) {
    ElMessage.warning('成员姓名不能为空')
    return
  }
  if (editingMemberId.value) {
    await projectApi.updateMember(projectId, editingMemberId.value, cleanMember(memberForm))
  } else {
    await projectApi.createMember(projectId, cleanMember(memberForm))
  }
  memberDialogVisible.value = false
  ElMessage.success('成员已保存')
  await reloadSelectedProject()
}

async function removeMember(member: Member) {
  const projectId = currentProjectId.value
  if (!projectId || !member.id) {
    return
  }
  await ElMessageBox.confirm(`确认删除成员「${member.name}」？`, '删除成员', { type: 'warning' })
  await projectApi.deleteMember(projectId, member.id)
  ElMessage.success('成员已删除')
  await reloadSelectedProject()
}

function openStageDialog(type: StageType, stage?: Stage) {
  editingStageId.value = stage?.id ?? null
  replaceReactive(stageForm, { ...blankStage(), type, sortOrder: selectedStages.value.length + 1, ...stage })
  stageDialogVisible.value = true
}

async function saveStage() {
  const projectId = currentProjectId.value
  if (!projectId || !stageForm.name.trim()) {
    ElMessage.warning('阶段名称不能为空')
    return
  }
  const payload = cleanStage(stageForm)
  if (editingStageId.value) {
    await projectApi.updateStage(projectId, editingStageId.value, payload)
  } else {
    await projectApi.createStage(projectId, payload)
  }
  stageDialogVisible.value = false
  ElMessage.success('阶段已保存')
  await reloadSelectedProject()
}

async function removeStage(stage: Stage) {
  const projectId = currentProjectId.value
  if (!projectId || !stage.id) {
    return
  }
  await ElMessageBox.confirm(`确认删除「${stage.name}」？`, '删除阶段', { type: 'warning' })
  await projectApi.deleteStage(projectId, stage.id)
  ElMessage.success('阶段已删除')
  await reloadSelectedProject()
}

function openOutputDialog(output?: Output) {
  editingOutputId.value = output?.id ?? null
  replaceReactive(outputForm, { ...blankOutput(), ...output })
  outputDialogVisible.value = true
}

async function saveOutput() {
  const projectId = currentProjectId.value
  if (!projectId || !outputForm.title.trim()) {
    ElMessage.warning('产出题目不能为空')
    return
  }
  const payload = cleanOutput(outputForm)
  if (editingOutputId.value) {
    await projectApi.updateOutput(projectId, editingOutputId.value, payload)
  } else {
    await projectApi.createOutput(projectId, payload)
  }
  outputDialogVisible.value = false
  ElMessage.success('产出已保存')
  await reloadSelectedProject()
}

async function removeOutput(output: Output) {
  const projectId = currentProjectId.value
  if (!projectId || !output.id) {
    return
  }
  await ElMessageBox.confirm(`确认删除产出「${output.title}」？`, '删除产出', { type: 'warning' })
  await projectApi.deleteOutput(projectId, output.id)
  ElMessage.success('产出已删除')
  await reloadSelectedProject()
}

function openDailyDialog(report?: DailyReport) {
  editingDailyId.value = report?.id ?? null
  replaceReactive(dailyForm, { ...blankDaily(), ...report })
  dailyDialogVisible.value = true
}

async function saveDaily() {
  const projectId = currentProjectId.value
  if (!projectId || !dailyForm.reportDate || !dailyForm.content?.trim()) {
    ElMessage.warning('日报日期和工作内容不能为空')
    return
  }
  const payload = cleanDaily(dailyForm)
  if (editingDailyId.value) {
    await projectApi.updateDaily(projectId, editingDailyId.value, payload)
  } else {
    await projectApi.createDaily(projectId, payload)
  }
  dailyDialogVisible.value = false
  ElMessage.success('日报已保存')
  await reloadSelectedProject()
}

async function removeDaily(report: DailyReport) {
  const projectId = currentProjectId.value
  if (!projectId || !report.id) {
    return
  }
  await ElMessageBox.confirm(`确认删除 ${formatDate(report.reportDate)} 的日报？`, '删除日报', { type: 'warning' })
  await projectApi.deleteDaily(projectId, report.id)
  ElMessage.success('日报已删除')
  await reloadSelectedProject()
}

function openWeeklyDialog(report?: WeeklyReport) {
  editingWeeklyId.value = report?.id ?? null
  replaceReactive(weeklyForm, { ...blankWeekly(), ...report })
  weeklyDialogVisible.value = true
}

async function saveWeekly() {
  const projectId = currentProjectId.value
  if (!projectId || !weeklyForm.weekStart || !weeklyForm.weekEnd || !weeklyForm.summary?.trim()) {
    ElMessage.warning('周报周期和会议摘要不能为空')
    return
  }
  if (weeklyForm.weekEnd < weeklyForm.weekStart) {
    ElMessage.warning('结束日期不能早于开始日期')
    return
  }
  const payload = cleanWeekly(weeklyForm)
  if (editingWeeklyId.value) {
    await projectApi.updateWeekly(projectId, editingWeeklyId.value, payload)
  } else {
    await projectApi.createWeekly(projectId, payload)
  }
  weeklyDialogVisible.value = false
  ElMessage.success('周报已保存')
  await reloadSelectedProject()
}

async function removeWeekly(report: WeeklyReport) {
  const projectId = currentProjectId.value
  if (!projectId || !report.id) {
    return
  }
  await ElMessageBox.confirm(`确认删除 ${formatDate(report.weekStart)} 周报？`, '删除周报', { type: 'warning' })
  await projectApi.deleteWeekly(projectId, report.id)
  ElMessage.success('周报已删除')
  await reloadSelectedProject()
}

async function reloadSelectedProject() {
  const projectId = currentProjectId.value
  if (!projectId) {
    return
  }
  selectedProject.value = await projectApi.detail(projectId)
  await Promise.all([loadProjects(), loadAttachments()])
}

async function loadAttachments() {
  const projectId = currentProjectId.value
  if (!projectId) {
    attachments.value = []
    return
  }
  attachments.value = await projectApi.listAttachments(projectId)
}

async function onFileInputChange(event: Event, category: AttachmentCategory) {
  const input = event.target as HTMLInputElement
  const projectId = currentProjectId.value
  const files = Array.from(input.files ?? [])
  if (!projectId || files.length === 0) {
    return
  }
  try {
    for (const file of files) {
      await projectApi.uploadAttachment(projectId, file, category)
    }
    ElMessage.success('附件已上传')
    await loadAttachments()
  } finally {
    input.value = ''
  }
}

async function removeAttachment(attachment: Attachment) {
  const projectId = currentProjectId.value
  if (!projectId) {
    return
  }
  await projectApi.deleteAttachment(projectId, attachment.id)
  ElMessage.success('附件已删除')
  await loadAttachments()
}

function attachmentsByCategory(category: AttachmentCategory) {
  return attachments.value.filter((item) => item.category === category)
}

function projectsByGroup(group: StageGroup) {
  return filteredProjects.value.filter((project) => group.statuses.includes(project.status))
}

function groupCount(key: StageKey) {
  const group = getStageGroup(key)
  if (stats.value?.statusCounts) {
    return group.statuses.reduce((total, status) => total + Number(stats.value?.statusCounts[status] ?? 0), 0)
  }
  return projects.value.filter((project) => group.statuses.includes(project.status)).length
}

function getStageGroup(key: StageKey) {
  return stageGroups.find((item) => item.key === key) ?? stageGroups[0]!
}

function statusLabel(status?: ProjectStatus) {
  return statusOptions.find((item) => item.value === status)?.label ?? '未设置'
}

function stageStatusLabel(status?: StageStatus) {
  return stageStatusOptions.find((item) => item.value === status)?.label ?? '未设置'
}

function stageTypeLabel(type?: StageType) {
  return stageTypeOptions.find((item) => item.value === type)?.label ?? '阶段'
}

function outputTypeLabel(type?: OutputType) {
  return outputTypeOptions.find((item) => item.value === type)?.label ?? '其他'
}

function outputStatusLabel(status?: OutputStatus) {
  return outputStatusOptions.find((item) => item.value === status)?.label ?? '计划中'
}

function statusTagType(status?: ProjectStatus) {
  if (status === 'COMPLETED' || status === 'ARCHIVED') {
    return 'success'
  }
  if (status === 'APPROVAL_PENDING' || status === 'DEMAND_SUBMITTED' || status === 'COMMUNICATING') {
    return 'warning'
  }
  if (status === 'SUSPENDED') {
    return 'danger'
  }
  return 'primary'
}

function stageTagType(status?: StageStatus) {
  if (status === 'DONE') {
    return 'success'
  }
  if (status === 'DELAYED') {
    return 'danger'
  }
  if (status === 'IN_PROGRESS') {
    return 'primary'
  }
  return 'info'
}

function outputTagType(status?: OutputStatus) {
  if (status === 'ACCEPTED') {
    return 'success'
  }
  if (status === 'DELIVERED') {
    return 'primary'
  }
  if (status === 'IN_PROGRESS') {
    return 'warning'
  }
  return 'info'
}

function formatMoney(value?: number) {
  return `${Number(value ?? 0).toFixed(1)} 万`
}

function formatPersonMonths(value?: number) {
  return `${Number(value ?? 0).toFixed(1)} 人月`
}

function formatDate(value?: string) {
  if (!value) {
    return '-'
  }
  return value.replaceAll('-', '/')
}

function formatFileSize(value: number) {
  if (value < 1024) {
    return `${value} B`
  }
  if (value < 1024 * 1024) {
    return `${(value / 1024).toFixed(1)} KB`
  }
  return `${(value / 1024 / 1024).toFixed(1)} MB`
}

function uniqueSorted(values: Array<string | undefined>) {
  return Array.from(new Set(values.filter((value): value is string => Boolean(value)))).sort((a, b) =>
    a.localeCompare(b, 'zh-CN'),
  )
}

function todayText() {
  return dateText(new Date())
}

function dateText(date: Date) {
  return date.toISOString().slice(0, 10)
}

function replaceReactive<T extends Record<string, unknown>>(target: T, source: T) {
  Object.keys(target).forEach((key) => {
    delete target[key]
  })
  Object.assign(target, source)
}

function pickProjectRequest(project: Project): ProjectRequest {
  return {
    name: project.name,
    projectCode: project.projectCode ?? '',
    status: project.status,
    category: project.category ?? '',
    level: project.level ?? '',
    source: project.source ?? '',
    type: project.type ?? '',
    demandUnit: project.demandUnit ?? '',
    demandContactName: project.demandContactName ?? '',
    demandContactPhone: project.demandContactPhone ?? '',
    executionDepartment: project.executionDepartment ?? '',
    principalName: project.principalName ?? '',
    principalDepartment: project.principalDepartment ?? '',
    principalEmail: project.principalEmail ?? '',
    principalPhone: project.principalPhone ?? '',
    budgetAmount: Number(project.budgetAmount ?? 0),
    expectedPersonMonths: Number(project.expectedPersonMonths ?? 0),
    usedPersonMonths: Number(project.usedPersonMonths ?? 0),
    startDate: project.startDate ?? '',
    endDate: project.endDate ?? '',
    actualEndDate: project.actualEndDate ?? '',
    progressPercent: Number(project.progressPercent ?? 0),
    tags: project.tags ?? '',
    researchDirection: project.researchDirection ?? '',
    researchBackground: project.researchBackground ?? '',
    summary: project.summary ?? '',
  }
}

function normalizeProjectRequest(project: ProjectRequest): ProjectRequest {
  const payload: ProjectRequest = { ...project }
  payload.name = project.name.trim()
  payload.projectCode = project.projectCode?.trim() ?? ''
  payload.demandUnit = project.demandUnit?.trim() ?? ''
  payload.demandContactName = project.demandContactName?.trim() ?? ''
  payload.demandContactPhone = project.demandContactPhone?.trim() ?? ''
  payload.executionDepartment = project.executionDepartment?.trim() ?? ''
  payload.principalName = project.principalName?.trim() ?? ''
  payload.principalDepartment = project.principalDepartment?.trim() ?? ''
  payload.principalEmail = project.principalEmail?.trim() ?? ''
  payload.principalPhone = project.principalPhone?.trim() ?? ''
  if (!payload.startDate) {
    delete payload.startDate
  }
  if (!payload.endDate) {
    delete payload.endDate
  }
  if (!payload.actualEndDate) {
    delete payload.actualEndDate
  }
  return payload
}

function cleanMember(member: Member): Member {
  const payload: Member = {
    ...member,
    name: member.name.trim(),
  }
  if (!payload.joinedDate) {
    delete payload.joinedDate
  }
  return payload
}

function cleanStage(stage: Stage): Stage {
  const payload: Stage = {
    ...stage,
    name: stage.name.trim(),
  }
  if (!payload.plannedDate) {
    delete payload.plannedDate
  }
  if (!payload.completedDate) {
    delete payload.completedDate
  }
  return payload
}

function cleanOutput(output: Output): Output {
  const payload: Output = {
    ...output,
    title: output.title.trim(),
  }
  if (!payload.plannedDate) {
    delete payload.plannedDate
  }
  if (!payload.completedDate) {
    delete payload.completedDate
  }
  return payload
}

function cleanDaily(report: DailyReport): DailyReport {
  return {
    ...report,
    createdBy: report.createdBy?.trim() ?? '',
  }
}

function cleanWeekly(report: WeeklyReport): WeeklyReport {
  return {
    ...report,
    createdBy: report.createdBy?.trim() ?? '',
  }
}
</script>

<template>
  <main class="project-app">
    <header class="app-header">
      <div class="brand-block">
        <div class="brand-mark">交</div>
        <div>
          <h1>科研项目看板</h1>
          <p>上海交通大学 · AI 使能服务项目管理</p>
        </div>
      </div>
      <div class="header-stats" aria-label="项目阶段统计">
        <button
          v-for="group in stageGroups"
          :key="group.key"
          type="button"
          class="header-stat"
          :class="{ 'is-active': activeMetric === group.key }"
          @click="activeMetric = activeMetric === group.key ? null : group.key"
        >
          <span class="stat-dot" :style="{ background: group.color }"></span>
          <span>{{ group.label }}</span>
          <strong>{{ groupCount(group.key) }}</strong>
        </button>
      </div>
    </header>

    <section v-if="view === 'board'" class="board-shell">
      <div class="toolbar">
        <el-select v-model="filters.year" aria-label="年份" class="filter-control">
          <el-option label="全部年份" value="all" />
          <el-option v-for="year in years" :key="year" :label="year" :value="year" />
        </el-select>
        <el-select v-model="filters.month" aria-label="月份" class="filter-control">
          <el-option label="全部月份" value="all" />
          <el-option v-for="month in 12" :key="month" :label="`${month}月`" :value="String(month).padStart(2, '0')" />
        </el-select>
        <el-select v-model="filters.demandUnit" aria-label="需求部门" class="filter-control">
          <el-option label="需求部门" value="all" />
          <el-option v-for="unit in demandUnits" :key="unit" :label="unit" :value="unit" />
        </el-select>
        <el-select v-model="filters.owner" aria-label="负责人" class="filter-control">
          <el-option label="负责人" value="all" />
          <el-option v-for="owner in owners" :key="owner" :label="owner" :value="owner" />
        </el-select>
        <el-select v-model="filters.statusGroup" aria-label="状态" class="filter-control" @change="activeMetric = null">
          <el-option label="全部状态" value="all" />
          <el-option v-for="group in stageGroups" :key="group.key" :label="group.label" :value="group.key" />
        </el-select>
        <div class="pm-filter">
          <span>人月范围</span>
          <el-slider v-model="personMonthRange" range :min="0" :max="30" :step="0.5" />
          <b>{{ personMonthRange[0] }} - {{ personMonthRange[1] }}</b>
        </div>
        <el-input
          v-model="filters.keyword"
          class="keyword-input"
          clearable
          :prefix-icon="Search"
          placeholder="关键字搜索"
        />
        <div class="toolbar-actions">
          <el-button :icon="Refresh" @click="resetFilters">重置</el-button>
          <el-button :icon="Refresh" :loading="loading" @click="loadProjects">刷新</el-button>
          <el-button type="primary" :icon="Plus" @click="openCreateProject">新建项目</el-button>
        </div>
      </div>

      <section class="overview">
        <div class="overview-metrics">
          <button
            v-for="group in stageGroups"
            :key="group.key"
            type="button"
            class="metric-card"
            :class="{ 'is-active': activeMetric === group.key }"
            @click="activeMetric = activeMetric === group.key ? null : group.key"
          >
            <span>{{ group.label }}</span>
            <strong>{{ groupCount(group.key) }}</strong>
            <small>{{ group.description }}</small>
          </button>
        </div>
        <div class="resource-panel">
          <div>
            <h2>资源消耗进度</h2>
            <p>金额单位：万元；已使用按项目进度估算，便于原型中的资源总览快速落地。</p>
          </div>
          <div class="resource-values">
            <span>已使用 <strong>{{ formatMoney(usedBudget) }}</strong></span>
            <span>预计总金额 <strong>{{ formatMoney(plannedBudget) }}</strong></span>
            <b>{{ usedBudgetPercent }}%</b>
          </div>
          <el-progress :percentage="usedBudgetPercent" :stroke-width="12" :show-text="false" />
        </div>
      </section>

      <section v-loading="loading" class="project-board" aria-label="科研项目看板">
        <article v-for="group in stageGroups" :key="group.key" class="board-column">
          <header class="column-header">
            <div>
              <span class="column-dot" :style="{ background: group.color }"></span>
              <strong>{{ group.label }}</strong>
            </div>
            <el-tag round>{{ projectsByGroup(group).length }}</el-tag>
          </header>
          <div class="column-body">
            <button
              v-for="project in projectsByGroup(group)"
              :key="project.id"
              type="button"
              class="project-card"
              @click="openProject(project)"
            >
              <span class="card-topline">
                <strong>{{ project.name }}</strong>
                <el-tag :type="statusTagType(project.status)" size="small">{{ statusLabel(project.status) }}</el-tag>
              </span>
              <span class="card-meta">{{ project.demandUnit || '-' }} · {{ project.principalName || '未设置负责人' }}</span>
              <span class="card-summary">{{ project.summary || '暂无项目概述' }}</span>
              <span class="card-progress">
                <el-progress :percentage="project.progressPercent ?? 0" :stroke-width="8" />
              </span>
              <span class="card-foot">
                <span>{{ formatPersonMonths(project.expectedPersonMonths) }}</span>
                <span>{{ formatMoney(project.budgetAmount) }}</span>
              </span>
            </button>
            <div v-if="projectsByGroup(group).length === 0" class="empty-column">暂无匹配项目</div>
          </div>
        </article>
      </section>
    </section>

    <section v-else-if="selectedProject" class="detail-shell">
      <div class="detail-header">
        <button type="button" class="back-button" @click="backToBoard">
          <el-icon><ArrowLeft /></el-icon>
          返回项目管理
        </button>
        <div class="detail-title-row">
          <div>
            <h2>{{ selectedProject.name }}</h2>
            <p>{{ selectedProject.projectCode || '未设置项目编号' }} · {{ selectedProject.demandUnit || '未设置需求单位' }}</p>
          </div>
          <div class="detail-actions">
            <el-tag :type="statusTagType(selectedProject.status)" size="large">{{ statusLabel(selectedProject.status) }}</el-tag>
            <el-button :icon="Edit" @click="openEditProject">编辑</el-button>
            <el-button :icon="Delete" type="danger" plain @click="removeSelectedProject">删除</el-button>
          </div>
        </div>
        <nav class="tabs" aria-label="项目详情导航">
          <button type="button" :class="{ 'is-active': activeTab === 'basic' }" @click="activeTab = 'basic'">
            <el-icon><FolderOpened /></el-icon> 基本信息
          </button>
          <button type="button" :class="{ 'is-active': activeTab === 'daily' }" @click="activeTab = 'daily'">
            <el-icon><Document /></el-icon> 日报
          </button>
          <button type="button" :class="{ 'is-active': activeTab === 'weekly' }" @click="activeTab = 'weekly'">
            <el-icon><User /></el-icon> 周例会
          </button>
          <button type="button" :class="{ 'is-active': activeTab === 'stage' }" @click="activeTab = 'stage'">
            <el-icon><Calendar /></el-icon> 里程碑
          </button>
          <button type="button" :class="{ 'is-active': activeTab === 'output' }" @click="activeTab = 'output'">
            <el-icon><Files /></el-icon> 项目产出
          </button>
        </nav>
      </div>

      <div v-if="activeTab === 'basic'" class="detail-layout">
        <main class="main-col">
          <section class="panel">
            <div class="panel-head">
              <h3>项目概述</h3>
            </div>
            <p class="rich-text">{{ selectedProject.summary || '-' }}</p>
            <div class="meta-grid">
              <div><span>研究方向</span><strong>{{ selectedProject.researchDirection || '-' }}</strong></div>
              <div><span>项目背景</span><strong>{{ selectedProject.researchBackground || '-' }}</strong></div>
              <div><span>项目标签</span><strong>{{ selectedProject.tags || '-' }}</strong></div>
            </div>
          </section>

          <section class="panel">
            <div class="panel-head">
              <h3>里程碑</h3>
              <el-button link type="primary" :icon="Plus" @click="openStageDialog('MILESTONE')">添加里程碑</el-button>
            </div>
            <el-table :data="milestones" empty-text="暂无里程碑" stripe>
              <el-table-column prop="name" label="名称" min-width="220" />
              <el-table-column label="状态" width="100">
                <template #default="{ row }: { row: Stage }">
                  <el-tag :type="stageTagType(row.status)">{{ stageStatusLabel(row.status) }}</el-tag>
                </template>
              </el-table-column>
              <el-table-column label="截止时间" width="130">
                <template #default="{ row }: { row: Stage }">{{ formatDate(row.plannedDate) }}</template>
              </el-table-column>
              <el-table-column label="操作" width="150">
                <template #default="{ row }: { row: Stage }">
                  <el-button link type="primary" @click="openStageDialog('MILESTONE', row)">编辑</el-button>
                  <el-button link type="danger" @click="removeStage(row)">删除</el-button>
                </template>
              </el-table-column>
            </el-table>
          </section>

          <section class="panel">
            <div class="panel-head">
              <h3>验收目标</h3>
              <el-button link type="primary" :icon="Plus" @click="openStageDialog('ACCEPTANCE')">添加验收目标</el-button>
            </div>
            <el-table :data="acceptanceGoals" empty-text="暂无验收目标" stripe>
              <el-table-column prop="name" label="目标" min-width="220" />
              <el-table-column label="状态" width="100">
                <template #default="{ row }: { row: Stage }">
                  <el-tag :type="stageTagType(row.status)">{{ stageStatusLabel(row.status) }}</el-tag>
                </template>
              </el-table-column>
              <el-table-column prop="remark" label="说明" min-width="180" />
              <el-table-column label="操作" width="150">
                <template #default="{ row }: { row: Stage }">
                  <el-button link type="primary" @click="openStageDialog('ACCEPTANCE', row)">编辑</el-button>
                  <el-button link type="danger" @click="removeStage(row)">删除</el-button>
                </template>
              </el-table-column>
            </el-table>
          </section>

          <section class="panel">
            <div class="panel-head">
              <h3>项目附件</h3>
            </div>
            <label class="upload-zone">
              <input type="file" multiple @change="onFileInputChange($event, 'PROJECT')" />
              <el-icon><UploadFilled /></el-icon>
              <span>拖拽文件至此区域或浏览本地文件</span>
              <small>支持文档、表格、PDF、图片、PPT 等常见附件</small>
            </label>
            <ul class="attachment-list">
              <li v-for="attachment in attachmentsByCategory('PROJECT')" :key="attachment.id">
                <a :href="attachment.downloadUrl" target="_blank">{{ attachment.originalName }}</a>
                <span>{{ formatFileSize(attachment.sizeBytes) }}</span>
                <el-button link type="danger" @click="removeAttachment(attachment)">删除</el-button>
              </li>
            </ul>
          </section>
        </main>

        <aside class="side-col">
          <section class="panel">
            <div class="panel-head">
              <h3>基本信息</h3>
            </div>
            <dl class="info-list">
              <div><dt>项目状态</dt><dd>{{ statusLabel(selectedProject.status) }}</dd></div>
              <div><dt>项目类型</dt><dd>{{ selectedProject.type || '-' }}</dd></div>
              <div><dt>需求单位</dt><dd>{{ selectedProject.demandUnit || '-' }}</dd></div>
              <div><dt>需求对接人</dt><dd>{{ selectedProject.demandContactName || '-' }}</dd></div>
              <div><dt>执行部门</dt><dd>{{ selectedProject.executionDepartment || '-' }}</dd></div>
              <div><dt>项目负责人</dt><dd>{{ selectedProject.principalName || '-' }}</dd></div>
              <div><dt>预算</dt><dd>{{ formatMoney(selectedProject.budgetAmount) }}</dd></div>
              <div><dt>人月</dt><dd>{{ formatPersonMonths(selectedProject.expectedPersonMonths) }}</dd></div>
            </dl>
          </section>

          <section class="panel">
            <div class="panel-head">
              <h3>项目进展</h3>
            </div>
            <el-progress type="dashboard" :percentage="completionRate" />
            <el-timeline>
              <el-timeline-item
                v-for="stage in selectedStages"
                :key="stage.id ?? stage.name"
                :timestamp="formatDate(stage.plannedDate)"
                :type="stage.status === 'DONE' ? 'success' : stage.status === 'DELAYED' ? 'danger' : 'primary'"
              >
                {{ stage.name }}
              </el-timeline-item>
            </el-timeline>
          </section>

          <section class="panel">
            <div class="panel-head">
              <h3>项目成员</h3>
              <el-button link type="primary" :icon="Plus" @click="openMemberDialog()">添加</el-button>
            </div>
            <div class="member-list">
              <article v-for="member in selectedMembers" :key="member.id ?? member.name" class="member-item">
                <span class="avatar">{{ member.name.slice(0, 1) }}</span>
                <div>
                  <strong>{{ member.name }}</strong>
                  <p>{{ member.role || '-' }} · {{ formatPersonMonths(member.workloadPersonMonths) }}</p>
                </div>
                <el-dropdown>
                  <el-button text>操作</el-button>
                  <template #dropdown>
                    <el-dropdown-menu>
                      <el-dropdown-item @click="openMemberDialog(member)">编辑</el-dropdown-item>
                      <el-dropdown-item @click="removeMember(member)">删除</el-dropdown-item>
                    </el-dropdown-menu>
                  </template>
                </el-dropdown>
              </article>
              <div v-if="selectedMembers.length === 0" class="empty-inline">暂无成员</div>
            </div>
          </section>
        </aside>
      </div>

      <section v-if="activeTab === 'daily'" class="tab-panel">
        <div class="panel">
          <div class="panel-head">
            <h3>进展记录</h3>
            <div class="panel-actions">
              <el-date-picker v-model="filters.dailyDate" value-format="YYYY-MM-DD" placeholder="全部日期" clearable />
              <el-button type="primary" :icon="Plus" @click="openDailyDialog()">新增记录</el-button>
            </div>
          </div>
          <div class="log-list">
            <article v-for="report in selectedDailyReports" :key="report.id ?? report.reportDate" class="log-card">
              <header>
                <div>
                  <strong>{{ formatDate(report.reportDate) }}</strong>
                  <span>{{ report.createdBy || '未设置记录人' }} · {{ report.workHours ?? 0 }} 小时</span>
                </div>
                <div>
                  <el-button link type="primary" @click="openDailyDialog(report)">编辑</el-button>
                  <el-button link type="danger" @click="removeDaily(report)">删除</el-button>
                </div>
              </header>
              <h4>工作内容</h4>
              <p>{{ report.content || '-' }}</p>
              <h4>风险问题</h4>
              <p>{{ report.risk || '-' }}</p>
              <h4>下一步计划</h4>
              <p>{{ report.nextPlan || '-' }}</p>
            </article>
            <el-empty v-if="selectedDailyReports.length === 0" description="该日期暂无进展记录" />
          </div>
        </div>
        <div class="panel">
          <div class="panel-head">
            <h3>进展附件</h3>
          </div>
          <label class="upload-zone">
            <input type="file" multiple @change="onFileInputChange($event, 'DAILY_REPORT')" />
            <el-icon><UploadFilled /></el-icon>
            <span>上传日报附件</span>
            <small>支持文档、图片、PDF 等</small>
          </label>
          <ul class="attachment-list">
            <li v-for="attachment in attachmentsByCategory('DAILY_REPORT')" :key="attachment.id">
              <a :href="attachment.downloadUrl" target="_blank">{{ attachment.originalName }}</a>
              <span>{{ formatFileSize(attachment.sizeBytes) }}</span>
              <el-button link type="danger" @click="removeAttachment(attachment)">删除</el-button>
            </li>
          </ul>
        </div>
      </section>

      <section v-if="activeTab === 'weekly'" class="tab-panel">
        <div class="panel">
          <div class="panel-head">
            <h3>周例会记录</h3>
            <el-button type="primary" :icon="Plus" @click="openWeeklyDialog()">新增记录</el-button>
          </div>
          <div class="log-list">
            <article v-for="report in selectedWeeklyReports" :key="report.id ?? report.weekStart" class="log-card">
              <header>
                <div>
                  <strong>{{ formatDate(report.weekStart) }} - {{ formatDate(report.weekEnd) }}</strong>
                  <span>{{ report.createdBy || '未设置记录人' }} · 完成度 {{ report.completionPercent ?? 0 }}%</span>
                </div>
                <div>
                  <el-button link type="primary" @click="openWeeklyDialog(report)">编辑</el-button>
                  <el-button link type="danger" @click="removeWeekly(report)">删除</el-button>
                </div>
              </header>
              <h4>会议摘要</h4>
              <p>{{ report.summary || '-' }}</p>
              <h4>风险问题</h4>
              <p>{{ report.risk || '-' }}</p>
              <h4>待办</h4>
              <p>{{ report.nextWeekPlan || '-' }}</p>
            </article>
            <el-empty v-if="selectedWeeklyReports.length === 0" description="暂无周例会记录" />
          </div>
        </div>
        <div class="panel">
          <div class="panel-head">
            <h3>周报附件</h3>
          </div>
          <label class="upload-zone">
            <input type="file" multiple @change="onFileInputChange($event, 'WEEKLY_REPORT')" />
            <el-icon><UploadFilled /></el-icon>
            <span>上传周报附件</span>
            <small>支持会议纪要、截图和补充材料</small>
          </label>
          <ul class="attachment-list">
            <li v-for="attachment in attachmentsByCategory('WEEKLY_REPORT')" :key="attachment.id">
              <a :href="attachment.downloadUrl" target="_blank">{{ attachment.originalName }}</a>
              <span>{{ formatFileSize(attachment.sizeBytes) }}</span>
              <el-button link type="danger" @click="removeAttachment(attachment)">删除</el-button>
            </li>
          </ul>
        </div>
      </section>

      <section v-if="activeTab === 'stage'" class="tab-panel">
        <div class="panel">
          <div class="panel-head">
            <h3>项目阶段</h3>
            <el-button type="primary" :icon="Plus" @click="openStageDialog('TIMELINE')">新增阶段</el-button>
          </div>
          <div class="stage-grid">
            <article v-for="stage in [...timelineStages, ...milestones, ...acceptanceGoals]" :key="stage.id ?? stage.name" class="stage-card">
              <div>
                <el-tag>{{ stageTypeLabel(stage.type) }}</el-tag>
                <el-tag :type="stageTagType(stage.status)">{{ stageStatusLabel(stage.status) }}</el-tag>
              </div>
              <h4>{{ stage.name }}</h4>
              <p>{{ stage.remark || '暂无说明' }}</p>
              <footer>
                <span>{{ formatDate(stage.plannedDate) }}</span>
                <div>
                  <el-button link type="primary" @click="openStageDialog(stage.type, stage)">编辑</el-button>
                  <el-button link type="danger" @click="removeStage(stage)">删除</el-button>
                </div>
              </footer>
            </article>
          </div>
        </div>
      </section>

      <section v-if="activeTab === 'output'" class="tab-panel">
        <div class="panel">
          <div class="panel-head">
            <h3>项目产出</h3>
            <el-button type="primary" :icon="Plus" @click="openOutputDialog()">新增产出</el-button>
          </div>
          <el-table :data="selectedOutputs" stripe empty-text="暂无项目产出">
            <el-table-column label="类型" width="130">
              <template #default="{ row }: { row: Output }">{{ outputTypeLabel(row.type) }}</template>
            </el-table-column>
            <el-table-column prop="title" label="题目" min-width="240" />
            <el-table-column prop="ownerName" label="负责人" width="120" />
            <el-table-column label="状态" width="110">
              <template #default="{ row }: { row: Output }">
                <el-tag :type="outputTagType(row.status)">{{ outputStatusLabel(row.status) }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="计划日期" width="130">
              <template #default="{ row }: { row: Output }">{{ formatDate(row.plannedDate) }}</template>
            </el-table-column>
            <el-table-column label="操作" width="150">
              <template #default="{ row }: { row: Output }">
                <el-button link type="primary" @click="openOutputDialog(row)">编辑</el-button>
                <el-button link type="danger" @click="removeOutput(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
        <div class="panel">
          <div class="panel-head">
            <h3>产出附件</h3>
          </div>
          <label class="upload-zone">
            <input type="file" multiple accept=".pdf,.png,.jpg,.jpeg" @change="onFileInputChange($event, 'OUTPUT')" />
            <el-icon><UploadFilled /></el-icon>
            <span>拖拽文件至此区域或浏览本地文件</span>
            <small>仅建议上传 PDF、PNG、JPG、JPEG</small>
          </label>
          <ul class="attachment-list">
            <li v-for="attachment in attachmentsByCategory('OUTPUT')" :key="attachment.id">
              <a :href="attachment.downloadUrl" target="_blank">{{ attachment.originalName }}</a>
              <span>{{ formatFileSize(attachment.sizeBytes) }}</span>
              <el-button link type="danger" @click="removeAttachment(attachment)">删除</el-button>
            </li>
          </ul>
        </div>
      </section>
    </section>

    <el-dialog v-model="projectDialogVisible" :title="editingProjectId ? '编辑项目' : '新建项目'" width="880px">
      <el-form label-position="top" class="form-grid">
        <el-form-item label="项目名称" class="span-2" required>
          <el-input v-model="projectForm.name" maxlength="80" show-word-limit placeholder="请输入项目名称" />
        </el-form-item>
        <el-form-item label="项目编号">
          <el-input v-model="projectForm.projectCode" placeholder="如 SJTU-AI-2026-001" />
        </el-form-item>
        <el-form-item label="项目状态">
          <el-select v-model="projectForm.status">
            <el-option v-for="item in statusOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="需求单位">
          <el-input v-model="projectForm.demandUnit" />
        </el-form-item>
        <el-form-item label="执行部门">
          <el-input v-model="projectForm.executionDepartment" />
        </el-form-item>
        <el-form-item label="项目负责人">
          <el-input v-model="projectForm.principalName" />
        </el-form-item>
        <el-form-item label="需求对接人">
          <el-input v-model="projectForm.demandContactName" />
        </el-form-item>
        <el-form-item label="预算金额（万元）">
          <el-input-number v-model="projectForm.budgetAmount" :min="0" :precision="2" controls-position="right" />
        </el-form-item>
        <el-form-item label="预计人月">
          <el-input-number v-model="projectForm.expectedPersonMonths" :min="0" :precision="2" controls-position="right" />
        </el-form-item>
        <el-form-item label="已用人月">
          <el-input-number v-model="projectForm.usedPersonMonths" :min="0" :precision="2" controls-position="right" />
        </el-form-item>
        <el-form-item label="进度">
          <el-slider v-model="projectForm.progressPercent" :min="0" :max="100" />
        </el-form-item>
        <el-form-item label="开始日期">
          <el-date-picker v-model="projectForm.startDate" value-format="YYYY-MM-DD" />
        </el-form-item>
        <el-form-item label="计划结束">
          <el-date-picker v-model="projectForm.endDate" value-format="YYYY-MM-DD" />
        </el-form-item>
        <el-form-item label="项目概述" class="span-2">
          <el-input v-model="projectForm.summary" type="textarea" :rows="4" />
        </el-form-item>
        <el-form-item label="研究方向">
          <el-input v-model="projectForm.researchDirection" />
        </el-form-item>
        <el-form-item label="标签">
          <el-input v-model="projectForm.tags" placeholder="多个标签用逗号分隔" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="projectDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveProject">提交</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="memberDialogVisible" :title="editingMemberId ? '编辑成员' : '新增成员'" width="560px">
      <el-form label-position="top" class="form-grid compact">
        <el-form-item label="姓名" required><el-input v-model="memberForm.name" /></el-form-item>
        <el-form-item label="角色"><el-input v-model="memberForm.role" /></el-form-item>
        <el-form-item label="部门"><el-input v-model="memberForm.department" /></el-form-item>
        <el-form-item label="人月"><el-input-number v-model="memberForm.workloadPersonMonths" :min="0" :precision="2" /></el-form-item>
        <el-form-item label="邮箱"><el-input v-model="memberForm.email" /></el-form-item>
        <el-form-item label="电话"><el-input v-model="memberForm.phone" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="memberDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="saveMember">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="stageDialogVisible" :title="editingStageId ? '编辑阶段' : '新增阶段'" width="620px">
      <el-form label-position="top" class="form-grid compact">
        <el-form-item label="阶段名称" class="span-2" required><el-input v-model="stageForm.name" /></el-form-item>
        <el-form-item label="类型">
          <el-select v-model="stageForm.type">
            <el-option v-for="item in stageTypeOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="stageForm.status">
            <el-option v-for="item in stageStatusOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="计划日期"><el-date-picker v-model="stageForm.plannedDate" value-format="YYYY-MM-DD" /></el-form-item>
        <el-form-item label="完成日期"><el-date-picker v-model="stageForm.completedDate" value-format="YYYY-MM-DD" /></el-form-item>
        <el-form-item label="说明" class="span-2"><el-input v-model="stageForm.remark" type="textarea" :rows="3" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="stageDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="saveStage">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="outputDialogVisible" :title="editingOutputId ? '编辑产出' : '新增产出'" width="620px">
      <el-form label-position="top" class="form-grid compact">
        <el-form-item label="类型">
          <el-select v-model="outputForm.type">
            <el-option v-for="item in outputTypeOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="outputForm.status">
            <el-option v-for="item in outputStatusOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="题目" class="span-2" required><el-input v-model="outputForm.title" /></el-form-item>
        <el-form-item label="负责人"><el-input v-model="outputForm.ownerName" /></el-form-item>
        <el-form-item label="计划日期"><el-date-picker v-model="outputForm.plannedDate" value-format="YYYY-MM-DD" /></el-form-item>
        <el-form-item label="说明" class="span-2"><el-input v-model="outputForm.description" type="textarea" :rows="3" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="outputDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="saveOutput">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="dailyDialogVisible" :title="editingDailyId ? '编辑日报' : '新增日报'" width="620px">
      <el-form label-position="top" class="form-grid compact">
        <el-form-item label="日期" required><el-date-picker v-model="dailyForm.reportDate" value-format="YYYY-MM-DD" /></el-form-item>
        <el-form-item label="记录人"><el-input v-model="dailyForm.createdBy" /></el-form-item>
        <el-form-item label="工时"><el-input-number v-model="dailyForm.workHours" :min="0" :max="24" :precision="1" /></el-form-item>
        <el-form-item label="工作内容" class="span-2" required><el-input v-model="dailyForm.content" type="textarea" :rows="3" /></el-form-item>
        <el-form-item label="风险问题" class="span-2"><el-input v-model="dailyForm.risk" type="textarea" :rows="2" /></el-form-item>
        <el-form-item label="下一步计划" class="span-2"><el-input v-model="dailyForm.nextPlan" type="textarea" :rows="2" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dailyDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="saveDaily">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="weeklyDialogVisible" :title="editingWeeklyId ? '编辑周报' : '新增周报'" width="620px">
      <el-form label-position="top" class="form-grid compact">
        <el-form-item label="开始日期" required><el-date-picker v-model="weeklyForm.weekStart" value-format="YYYY-MM-DD" /></el-form-item>
        <el-form-item label="结束日期" required><el-date-picker v-model="weeklyForm.weekEnd" value-format="YYYY-MM-DD" /></el-form-item>
        <el-form-item label="记录人"><el-input v-model="weeklyForm.createdBy" /></el-form-item>
        <el-form-item label="完成度"><el-slider v-model="weeklyForm.completionPercent" :min="0" :max="100" /></el-form-item>
        <el-form-item label="周例会纪要" class="span-2" required><el-input v-model="weeklyForm.summary" type="textarea" :rows="3" /></el-form-item>
        <el-form-item label="风险问题" class="span-2"><el-input v-model="weeklyForm.risk" type="textarea" :rows="2" /></el-form-item>
        <el-form-item label="下周计划" class="span-2"><el-input v-model="weeklyForm.nextWeekPlan" type="textarea" :rows="2" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="weeklyDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="saveWeekly">保存</el-button>
      </template>
    </el-dialog>
  </main>
</template>
