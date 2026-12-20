<script setup lang="ts">
import { CheckCircle2, Download, FolderOpen, File, X, AlertCircle } from 'lucide-vue-next'
import { useAppStore } from '../stores/appStore'
import type { DownloadToastItem } from '../../../shared/types'

const store = useAppStore()

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B'
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`
  return `${bytes} B`
}

function getPercent(item: DownloadToastItem): number {
  if (item.state === 'completed') return 100
  if (!item.totalBytes || item.totalBytes <= 0) return 0
  return Math.min(100, Math.round((item.receivedBytes / item.totalBytes) * 100))
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="store.downloads.length > 0"
      class="fixed bottom-4 right-4 z-50 flex w-80 max-w-[calc(100vw-32px)] flex-col gap-2"
    >
      <div
        v-for="item in store.downloads"
        :key="item.id"
        class="rounded-2xl border border-lindo-border bg-lindo-card/95 p-3 text-xs text-zinc-900 shadow-2xl shadow-black/35 backdrop-blur-xl dark:text-zinc-100"
      >
        <div class="flex items-start gap-2.5">
          <div
            class="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
            :class="
              item.state === 'completed'
                ? 'bg-emerald-500/15 text-emerald-500'
                : item.state === 'interrupted' || item.state === 'cancelled'
                  ? 'bg-rose-500/15 text-rose-400'
                  : 'bg-lindo-accentSoft text-lindo-accent'
            "
          >
            <CheckCircle2 v-if="item.state === 'completed'" class="h-4 w-4" />
            <AlertCircle
              v-else-if="item.state === 'interrupted' || item.state === 'cancelled'"
              class="h-4 w-4"
            />
            <Download v-else class="h-4 w-4 animate-bounce" />
          </div>

          <div class="min-w-0 flex-1">
            <div class="flex items-center justify-between gap-2">
              <span class="font-bold">
                {{
                  item.state === 'completed'
                    ? '下载完成'
                    : item.state === 'cancelled'
                      ? '已取消下载'
                      : item.state === 'interrupted'
                        ? '下载中断'
                        : `正在下载 ${getPercent(item)}%`
                }}
              </span>
              <button
                class="rounded-md p-0.5 text-zinc-400 transition hover:bg-lindo-hover hover:text-zinc-900 dark:hover:text-zinc-100"
                @click="store.dismissDownload(item.id)"
              >
                <X class="h-3.5 w-3.5" />
              </button>
            </div>

            <div class="mt-0.5 truncate text-[11px] text-zinc-500 dark:text-zinc-400" :title="item.filename">
              {{ item.filename }}
              <span v-if="item.totalBytes > 0">
                · {{ formatBytes(item.state === 'completed' ? item.totalBytes : item.receivedBytes) }}
                <template v-if="item.state === 'progressing'">
                  / {{ formatBytes(item.totalBytes) }}
                </template>
              </span>
            </div>

            <div
              v-if="item.state === 'progressing'"
              class="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-lindo-hover"
            >
              <div
                class="h-full rounded-full bg-lindo-accent transition-all duration-150"
                :style="{ width: `${getPercent(item)}%` }"
              />
            </div>

            <div v-if="item.state === 'completed' && item.savePath" class="mt-2 flex items-center gap-1.5">
              <button
                class="flex items-center gap-1 rounded-lg bg-lindo-accentSoft px-2.5 py-1 text-[11px] font-semibold text-lindo-accent transition hover:opacity-90"
                @click="store.openDownloadedFile(item.savePath)"
              >
                <File class="h-3 w-3" />
                <span>打开文件</span>
              </button>
              <button
                class="flex items-center gap-1 rounded-lg border border-lindo-border bg-lindo-rail px-2.5 py-1 text-[11px] font-medium text-zinc-600 transition hover:border-lindo-accent/50 hover:text-lindo-accent dark:text-zinc-300"
                @click="store.showItemInFolder(item.savePath)"
              >
                <FolderOpen class="h-3 w-3" />
                <span>打开文件夹</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
