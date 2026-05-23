import axios, { AxiosError, type AxiosInstance, type AxiosRequestConfig, type AxiosResponse } from 'axios'
import { ElMessage } from 'element-plus'

declare module 'axios' {
  export interface AxiosRequestConfig {
    showErrorMessage?: boolean
  }
}

export interface ApiResponse<T> {
  code?: number
  success?: boolean
  data: T
  message: string
  timestamp?: string
}

export type RequestConfig = AxiosRequestConfig

const timeout = Number(import.meta.env.VITE_API_TIMEOUT || 15000)

const service: AxiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: Number.isFinite(timeout) ? timeout : 15000,
})

service.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token')

  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }

  return config
})

function isApiResponse<T>(payload: unknown): payload is ApiResponse<T> {
  return (
    typeof payload === 'object' &&
    payload !== null &&
    'data' in payload &&
    'message' in payload &&
    ('code' in payload || 'success' in payload)
  )
}

function isSuccessCode(code: number): boolean {
  return code === 0 || code === 200
}

function getErrorMessage(error: unknown): string {
  if (error instanceof AxiosError) {
    const status = error.response?.status

    if (status === 401) {
      return '登录状态已失效，请重新登录'
    }

    if (status === 403) {
      return '当前账号没有操作权限'
    }

    if (status && status >= 500) {
      return '服务暂时不可用，请稍后重试'
    }

    return error.message || '网络请求失败'
  }

  if (error instanceof Error) {
    return error.message
  }

  return '请求处理失败'
}

function normalizeResponse<T>(response: AxiosResponse<ApiResponse<T> | T>): T {
  const payload = response.data

  if (isApiResponse<T>(payload)) {
    if (payload.success === true || (payload.code !== undefined && isSuccessCode(payload.code))) {
      return payload.data
    }

    throw new Error(payload.message || '接口返回异常')
  }

  return payload as T
}

export async function request<T = unknown>(config: RequestConfig): Promise<T> {
  try {
    const response = await service.request<ApiResponse<T> | T>(config)

    return normalizeResponse<T>(response)
  } catch (error) {
    if (config.showErrorMessage !== false) {
      ElMessage.error(getErrorMessage(error))
    }

    throw error
  }
}

export const http = {
  get<T = unknown>(url: string, config?: RequestConfig): Promise<T> {
    return request<T>({ ...config, method: 'GET', url })
  },
  post<T = unknown, D = unknown>(url: string, data?: D, config?: RequestConfig): Promise<T> {
    return request<T>({ ...config, method: 'POST', url, data })
  },
  put<T = unknown, D = unknown>(url: string, data?: D, config?: RequestConfig): Promise<T> {
    return request<T>({ ...config, method: 'PUT', url, data })
  },
  delete<T = unknown>(url: string, config?: RequestConfig): Promise<T> {
    return request<T>({ ...config, method: 'DELETE', url })
  },
}
