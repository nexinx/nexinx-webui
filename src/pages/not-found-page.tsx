import { FileQuestionIcon } from 'lucide-react'
import { Link } from 'react-router-dom'

import { EmptyState } from '@/components/common/empty-state'
import { Button } from '@/components/ui/button'
import { t } from '@/i18n'

export default function NotFoundPage() {
  return (
    <EmptyState
      icon={FileQuestionIcon}
      title={t('Page not found')}
      description={t("The page you are looking for doesn't exist or has been moved.")}
      action={
        <Button asChild>
          <Link to="/dashboard">{t('Back to dashboard')}</Link>
        </Button>
      }
    />
  )
}
