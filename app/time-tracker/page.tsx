import { getToolMetadata } from '@/lib/seo-config'
import TimeTracker from '@/components/TimeTracker'
import BreadcrumbSchema, { generateBreadcrumbs } from '@/components/BreadcrumbSchema'
import FAQSchema from '@/components/FAQSchema'
import ToolPageLayout from '@/components/ToolPageLayout'

export const metadata = getToolMetadata('/time-tracker')

const faqs = [
  {
    question: 'Will my sessions sync across devices?',
    answer: 'No. History and the active timer are saved in this browser when local storage is available. There is no account, cloud sync or backup service.',
  },
  {
    question: 'Can I track rates and categories?',
    answer: 'Yes. Sessions include project names, categories, rates, currencies, durations, and calculated earnings.',
  },
  {
    question: 'What happens if I reload or close the page?',
    answer: 'If browser storage is available, the active session is restored when you return and elapsed time includes the time away. Stop the timer when the work ends. Clearing site data removes saved sessions.',
  },
]

export default function TimeTrackerPage() {
  const breadcrumbs = generateBreadcrumbs('/time-tracker')

  return (
    <>
      <BreadcrumbSchema items={breadcrumbs} />
      <FAQSchema faqs={faqs} />
      <ToolPageLayout
        toolPath="/time-tracker"
        eyebrow="Frontend tools"
        title="Track time and rates without signing into anything"
        description="Start a work timer, add an optional hourly rate, and save completed sessions in your browser."
        highlights={['Local browser storage', 'Rates and categories', 'Quick session history']}
        toolNote="Leave the rate blank to track time only. Earnings are estimates, grouped by the currency selected for each session."
        useCases={[
          {
            title: 'Freelance or contract work',
            description: 'Log time against a project and keep the hourly rate visible while you work, without setting up a full billing system.',
          },
          {
            title: 'Quick session logging',
            description: 'Track short blocks of work in the browser when you need something simpler than a dedicated desktop app.',
          },
          {
            title: 'Estimating earnings during the day',
            description: 'Because duration and rate stay together, the page works well when you want a rough live sense of the value of the current session.',
          },
        ]}
        helpfulPoints={[
  {
    "title": "1. Start a session",
    "description": "Press Start tracking for a quick timer. Optionally add a project, category, hourly rate and currency first."
  },
  {
    "title": "2. Stop when you finish",
    "description": "Stop the timer to save the duration and estimated earnings in your session history. Separate currencies remain separate totals."
  },
  {
    "title": "3. Keep your browser data",
    "description": "History is stored in this browser, with no cloud sync or export. Clearing site data or using another device will not retain it."
  }
]}
        faqs={faqs}
      >
        <TimeTracker />
      </ToolPageLayout>
    </>
  )
}
