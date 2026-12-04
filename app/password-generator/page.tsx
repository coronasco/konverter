import { getToolMetadata } from '@/lib/seo-config'
import PasswordGenerator from '@/components/PasswordGenerator'
import BreadcrumbSchema, { generateBreadcrumbs } from '@/components/BreadcrumbSchema'
import FAQSchema from '@/components/FAQSchema'
import ToolPageLayout from '@/components/ToolPageLayout'

export const metadata = getToolMetadata('/password-generator')

const faqs = [
  {
    question: 'How is the password strength shown?',
    answer: 'The tool estimates strength using character variety, length, and a simple entropy-based analysis. It also flags repeated or predictable patterns.',
  },
  {
    question: 'Can I control what characters are used?',
    answer: 'Yes. You can include or exclude uppercase, lowercase, numbers, symbols, similar characters, and ambiguous symbols.',
  },
  {
    question: 'Is the password generated in the browser?',
    answer: 'Yes. The generator runs directly in the page and keeps the workflow local to your browser.',
  },
]

export default function PasswordGeneratorPage() {
  const breadcrumbs = generateBreadcrumbs('/password-generator')

  return (
    <>
      <BreadcrumbSchema items={breadcrumbs} />
      <FAQSchema faqs={faqs} />
      <ToolPageLayout
        toolPath="/password-generator"
        eyebrow="Frontend tools"
        title="Generate a password, check it, copy it, move on"
        description="Choose the length and characters, generate a random password in your browser, then copy it to your password manager."
        highlights={['Strength feedback', 'Entropy analysis', 'Copy in one click']}
        toolNote="Use a unique password for each account. Strength and crack-time estimates do not guarantee account security."
        useCases={[
          {
            title: 'Setting up accounts or environments',
            description: 'Generate a strong password quickly while still checking whether the result has the right length and character mix for the job.',
          },
          {
            title: 'Teaching or documenting password choices',
            description: 'The analysis makes it easier to explain why one password is stronger than another during onboarding or internal docs work.',
          },
          {
            title: 'Avoiding weak defaults',
            description: 'Exclude similar-looking glyphs or ambiguous symbols when needed. The generator permits repeated characters and includes the groups you select.',
          },
        ]}
        helpfulPoints={[
  {
    "title": "1. Choose your options",
    "description": "Set the password length and permitted character groups. Exclude similar or ambiguous characters if you need to type the result."
  },
  {
    "title": "2. Generate a fresh password",
    "description": "The tool uses the browser cryptographic random-number API and includes each selected character group. Repeated characters can still occur."
  },
  {
    "title": "3. Store it safely",
    "description": "Copy the result into your password manager and use a different password for each account. Strength feedback is an estimate, not a guarantee."
  }
]}
        faqs={faqs}
      >
        <PasswordGenerator />
      </ToolPageLayout>
    </>
  )
}
