import {
  ActivityIcon,
  FlowerIcon,
  MapPinnedIcon,
  PackageIcon,
  RadioTowerIcon,
  ScanLineIcon,
  SendIcon,
  ServerIcon,
  TabletIcon,
  UsersIcon,
  type LucideIcon,
} from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Cell, Label, Pie, PieChart, XAxis, YAxis } from 'recharts'
import { Link } from 'react-router-dom'

import { EmptyState } from '@/components/common/empty-state'
import { PageHeader } from '@/components/common/page-header'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'
import { Skeleton } from '@/components/ui/skeleton'
import { useDashboardStats } from '@/features/resources'
import { useAuth } from '@/hooks/use-auth'
import { formatNumber, initials, timeAgo } from '@/lib/format'
import { LABEL_STATUS_LABELS } from '@/lib/labels'
import { canManage, isAdmin } from '@/lib/permissions'
import type { LabelStatus } from '@/lib/types'
import { cn } from '@/lib/utils'
import { t } from '@/i18n'

/** Material-style raised card (light mode); dark mode keeps the subtle outline. */
const ELEVATED =
  'rounded-md ring-0 shadow-[0_3px_1px_-2px_rgb(0_0_0/0.2),0_2px_2px_0_rgb(0_0_0/0.14),0_1px_5px_0_rgb(0_0_0/0.12)] dark:ring-1'
const ELEVATED_HOVER =
  'transition-shadow hover:shadow-[0_2px_4px_-1px_rgb(0_0_0/0.2),0_4px_5px_0_rgb(0_0_0/0.14),0_1px_10px_0_rgb(0_0_0/0.12)]'

function StatCard({
  title,
  value,
  hint,
  icon: Icon,
  to,
}: {
  title: string
  value: number | undefined
  hint?: string
  icon: LucideIcon
  to?: string
}) {
  const body = (
    <Card className={cn('h-full', ELEVATED, ELEVATED_HOVER)}>
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
        <CardDescription className="text-base font-semibold text-foreground/80">{title}</CardDescription>
        <Icon className="size-5 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        {value === undefined ? (
          <Skeleton className="h-8 w-20" />
        ) : (
          <p className="text-2xl font-semibold tabular-nums">{formatNumber(value)}</p>
        )}
        {hint && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  )
  return to ? (
    <Link to={to} className="rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
      {body}
    </Link>
  ) : (
    body
  )
}

// Chart configs are built at render time so their labels follow the selected language.
const statusConfig = () =>
  ({
    value: { label: t('Labels') },
    synced: { label: t(LABEL_STATUS_LABELS.synced), color: 'oklch(0.62 0.15 160)' },
    pending: { label: t(LABEL_STATUS_LABELS.pending), color: 'oklch(0.65 0.14 240)' },
    failed: { label: t(LABEL_STATUS_LABELS.failed), color: 'oklch(0.6 0.2 25)' },
    unbound: { label: t(LABEL_STATUS_LABELS.unbound), color: 'oklch(0.7 0.02 250)' },
  }) satisfies ChartConfig

const areaConfig = () => ({ value: { label: t('Racks'), color: 'var(--chart-1)' } }) satisfies ChartConfig
const sizeConfig = () => ({ value: { label: t('Templates'), color: 'var(--chart-4)' } }) satisfies ChartConfig

const ACTION_COLORS: Record<string, string> = {
  create: 'bg-emerald-500',
  update: 'bg-sky-500',
  delete: 'bg-red-500',
  bind: 'bg-emerald-500',
  unbind: 'bg-zinc-400',
  replace: 'bg-amber-500',
  import: 'bg-sky-500',
  login: 'bg-zinc-400',
  register: 'bg-primary',
}

export default function DashboardPage() {
  const { user } = useAuth()
  const { data, isLoading, isError, refetch } = useDashboardStats()
  const firstName = user?.full_name.split(' ')[0]

  const statusData =
    data?.labels_by_status.map((s) => ({ ...s, fill: `var(--color-${s.label})` })).filter((s) => s.value > 0) ?? []
  const totalLabels = data?.total_labels ?? 0

  if (isError) {
    return (
      <EmptyState
        icon={ActivityIcon}
        title={t("Couldn't load the dashboard")}
        description={t('Check your connection and try again.')}
        action={<Button onClick={() => refetch()}>{t('Retry')}</Button>}
      />
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={firstName ? t('Welcome back, {name}', { name: firstName }) : t('Welcome back')}
        description={t('Overview of your ePaper display infrastructure.')}
        actions={
          canManage(user) && (
            <>
              <Button variant="outline" asChild>
                <Link to="/products">
                  <PackageIcon /> {t('Products')}
                </Link>
              </Button>
              <Button asChild>
                <Link to="/scan">
                  <ScanLineIcon /> {t('Scan & assign')}
                </Link>
              </Button>
            </>
          )
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title={t('Labels')}
          value={data?.total_labels}
          icon={TabletIcon}
          to="/labels"
          hint={data ? t('{n} showing a product', { n: formatNumber(data.bound_labels) }) : undefined}
        />
        <StatCard
          title={t('Products')}
          value={data?.total_products}
          icon={PackageIcon}
          to="/products"
          hint={t('Items with prices')}
        />
        <StatCard
          title={t('Base stations online')}
          value={data?.online_stations}
          icon={RadioTowerIcon}
          to="/stations"
          hint={data ? `of ${formatNumber(data.total_stations)} registered` : undefined}
        />
        <StatCard
          title={t('Updates in progress')}
          value={data?.pending_updates}
          icon={SendIcon}
          to="/updates"
          hint={
            data
              ? t('{failed_updates_24h} failed in the last 24h', {
                  failed_updates_24h: formatNumber(data.failed_updates_24h),
                })
              : undefined
          }
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard title={t('Areas')} value={data?.total_areas} icon={MapPinnedIcon} to="/areas" />
        <StatCard
          title={t('Racks')}
          value={data?.total_racks}
          icon={ServerIcon}
          to="/racks"
          hint={data ? t('{total_slots} label slots', { total_slots: formatNumber(data.total_slots) }) : undefined}
        />
        <StatCard title={t('Templates')} value={data?.total_templates} icon={FlowerIcon} to="/templates" />
      </div>

      <div className="grid gap-4 lg:grid-cols-7">
        <Card className={cn('lg:col-span-4', ELEVATED)}>
          <CardHeader>
            <CardTitle>{t('Racks by area')}</CardTitle>
            <CardDescription>{t('Top areas by number of racks')}</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : data?.racks_by_area.length ? (
              <ChartContainer config={areaConfig()} className="h-64 w-full">
                <BarChart data={data.racks_by_area} margin={{ left: -20, right: 8 }}>
                  <CartesianGrid vertical={false} />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    interval={0}
                    tickFormatter={(v: string) => (v.length > 12 ? `${v.slice(0, 11)}…` : v)}
                  />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
                  <ChartTooltip cursor={false} content={<ChartTooltipContent hideIndicator />} />
                  <Bar dataKey="value" fill="var(--color-value)" radius={[6, 6, 0, 0]} maxBarSize={48} />
                </BarChart>
              </ChartContainer>
            ) : (
              <EmptyState
                icon={MapPinnedIcon}
                title={t('No areas yet')}
                description={t('Create an area to start adding racks.')}
              />
            )}
          </CardContent>
        </Card>

        <Card className={cn('lg:col-span-3', ELEVATED)}>
          <CardHeader>
            <CardTitle>{t('Label status')}</CardTitle>
            <CardDescription>{t('Are the displays showing the latest data?')}</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="mx-auto size-56 rounded-full" />
            ) : totalLabels ? (
              <ChartContainer config={statusConfig()} className="mx-auto aspect-square h-64">
                <PieChart>
                  <ChartTooltip content={<ChartTooltipContent nameKey="label" hideLabel />} />
                  <Pie data={statusData} dataKey="value" nameKey="label" innerRadius={62} strokeWidth={4}>
                    {statusData.map((s) => (
                      <Cell key={s.label} fill={statusConfig()[s.label as LabelStatus].color} />
                    ))}
                    <Label
                      content={({ viewBox }) =>
                        viewBox && 'cx' in viewBox ? (
                          <text x={viewBox.cx} y={viewBox.cy} textAnchor="middle" dominantBaseline="middle">
                            <tspan x={viewBox.cx} y={viewBox.cy} className="fill-foreground text-3xl font-semibold">
                              {formatNumber(totalLabels)}
                            </tspan>
                            <tspan x={viewBox.cx} y={(viewBox.cy ?? 0) + 22} className="fill-muted-foreground text-xs">
                              labels
                            </tspan>
                          </text>
                        ) : null
                      }
                    />
                  </Pie>
                  <ChartLegend content={<ChartLegendContent nameKey="label" />} />
                </PieChart>
              </ChartContainer>
            ) : (
              <EmptyState
                icon={TabletIcon}
                title={t('No labels yet')}
                description={t('Scan a product and a label to get started.')}
              />
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-7">
        <Card className={cn('lg:col-span-3', ELEVATED)}>
          <CardHeader>
            <CardTitle>{t('Templates by display size')}</CardTitle>
            <CardDescription>{t('Panel diagonal in inches')}</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-56 w-full" />
            ) : data?.templates_by_size.length ? (
              <ChartContainer config={sizeConfig()} className="h-56 w-full">
                <BarChart data={data.templates_by_size} layout="vertical" margin={{ left: 0, right: 16 }}>
                  <CartesianGrid horizontal={false} />
                  <XAxis type="number" allowDecimals={false} hide />
                  <YAxis dataKey="label" type="category" tickLine={false} axisLine={false} width={44} />
                  <ChartTooltip cursor={false} content={<ChartTooltipContent hideIndicator />} />
                  <Bar dataKey="value" fill="var(--color-value)" radius={6} maxBarSize={28} />
                </BarChart>
              </ChartContainer>
            ) : (
              <EmptyState icon={FlowerIcon} title={t('No templates yet')} />
            )}
          </CardContent>
        </Card>

        <Card className={cn('lg:col-span-4', ELEVATED)}>
          <CardHeader className="flex flex-row items-start justify-between">
            <div className="space-y-1.5">
              <CardTitle>{t('Recent activity')}</CardTitle>
              <CardDescription>{t('Latest changes across the platform')}</CardDescription>
            </div>
            {isAdmin(user) && (
              <Button variant="ghost" size="sm" asChild>
                <Link to="/users">
                  <UsersIcon /> {t('Users')}
                </Link>
              </Button>
            )}
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-4">
                {Array.from({ length: 5 }, (_, i) => (
                  <Skeleton key={i} className="h-9 w-full" />
                ))}
              </div>
            ) : data?.recent_activity.length ? (
              <ul className="space-y-4">
                {data.recent_activity.map((a) => (
                  <li key={a.id} className="flex items-center gap-3">
                    <div className="relative">
                      <Avatar className="size-8">
                        <AvatarFallback className="text-xs">{initials(a.user?.full_name ?? 'System')}</AvatarFallback>
                      </Avatar>
                      <span
                        className={`absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full ring-2 ring-card ${ACTION_COLORS[a.action] ?? 'bg-zinc-400'}`}
                        aria-hidden
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">{a.summary}</p>
                      <p className="truncate text-xs text-muted-foreground">{a.user?.full_name ?? 'System'}</p>
                    </div>
                    <time className="shrink-0 text-xs text-muted-foreground" dateTime={a.created_at}>
                      {timeAgo(a.created_at)}
                    </time>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={ActivityIcon} title={t('No activity yet')} />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
