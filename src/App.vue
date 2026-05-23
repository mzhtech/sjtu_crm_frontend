<script setup lang="ts">
import { DataBoard, FolderOpened, Plus, Search, TrendCharts, UserFilled } from '@element-plus/icons-vue'

interface MetricItem {
  label: string
  value: string
  trend: string
}

interface LeadItem {
  id: number
  name: string
  school: string
  stage: string
  owner: string
  updatedAt: string
}

interface TaskItem {
  label: string
  time: string
  type: 'primary' | 'success' | 'warning'
}

const metrics: MetricItem[] = [
  { label: '潜在客户', value: '128', trend: '+12.4%' },
  { label: '本周跟进', value: '46', trend: '+8' },
  { label: '重点项目', value: '18', trend: '+3' },
]

const leads: LeadItem[] = [
  {
    id: 1,
    name: '智慧校园联合实验室',
    school: '上海交通大学',
    stage: '需求确认',
    owner: '王明',
    updatedAt: '2026-05-23',
  },
  {
    id: 2,
    name: '科研成果转化平台',
    school: '医学院',
    stage: '方案评审',
    owner: '陈佳',
    updatedAt: '2026-05-22',
  },
  {
    id: 3,
    name: '校友企业合作库',
    school: '安泰经管学院',
    stage: '商务沟通',
    owner: '李睿',
    updatedAt: '2026-05-20',
  },
]

const tasks: TaskItem[] = [
  { label: '跟进科研成果转化平台评审意见', time: '09:30', type: 'primary' },
  { label: '同步智慧校园联合实验室预算', time: '14:00', type: 'success' },
  { label: '整理校友企业合作库联系人', time: '16:30', type: 'warning' },
]
</script>

<template>
  <main class="app-shell">
    <aside class="sidebar">
      <div class="brand">
        <span class="brand__mark">SJ</span>
        <div>
          <h1>交大 CRM</h1>
          <p>客户关系管理</p>
        </div>
      </div>

      <el-menu default-active="dashboard" class="nav-menu">
        <el-menu-item index="dashboard">
          <el-icon><DataBoard /></el-icon>
          <span>工作台</span>
        </el-menu-item>
        <el-menu-item index="customers">
          <el-icon><UserFilled /></el-icon>
          <span>客户管理</span>
        </el-menu-item>
        <el-menu-item index="projects">
          <el-icon><FolderOpened /></el-icon>
          <span>项目机会</span>
        </el-menu-item>
        <el-menu-item index="reports">
          <el-icon><TrendCharts /></el-icon>
          <span>数据报表</span>
        </el-menu-item>
      </el-menu>
    </aside>

    <section class="workspace">
      <header class="topbar">
        <div>
          <p class="eyebrow">今日概览</p>
          <h2>客户运营工作台</h2>
        </div>
        <div class="topbar__actions">
          <el-button :icon="Search" circle aria-label="搜索" />
          <el-button type="primary" :icon="Plus">新增客户</el-button>
        </div>
      </header>

      <section class="metrics-grid">
        <article v-for="metric in metrics" :key="metric.label" class="metric-card">
          <p>{{ metric.label }}</p>
          <strong>{{ metric.value }}</strong>
          <el-tag type="success" size="small">{{ metric.trend }}</el-tag>
        </article>
      </section>

      <section class="content-grid">
        <el-card class="data-card" shadow="never">
          <template #header>
            <div class="card-header">
              <span>重点机会</span>
              <el-button text type="primary">查看全部</el-button>
            </div>
          </template>

          <el-table :data="leads" height="318" style="width: 100%">
            <el-table-column prop="name" label="项目名称" min-width="180" />
            <el-table-column prop="school" label="院系/单位" min-width="150" />
            <el-table-column prop="stage" label="阶段" width="110">
              <template #default="{ row }: { row: LeadItem }">
                <el-tag>{{ row.stage }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="owner" label="负责人" width="100" />
            <el-table-column prop="updatedAt" label="更新时间" width="130" />
          </el-table>
        </el-card>

        <el-card class="data-card" shadow="never">
          <template #header>
            <div class="card-header">
              <span>待办提醒</span>
              <el-button text type="primary">新建</el-button>
            </div>
          </template>

          <el-timeline>
            <el-timeline-item
              v-for="task in tasks"
              :key="task.label"
              :timestamp="task.time"
              :type="task.type"
            >
              {{ task.label }}
            </el-timeline-item>
          </el-timeline>
        </el-card>
      </section>
    </section>
  </main>
</template>
