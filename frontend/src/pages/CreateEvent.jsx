import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api, { errorMessage } from '../api/client'
import { IMAGE_ACCEPT, checkImage, uploadImage } from '../api/images'
import { Alert, Button, Field, Input, Select, Textarea } from '../components/ui'
import { useAuth } from '../context/AuthContext'

const STEPS = ['Basic details', 'Location & contact', 'Images']
const CATEGORIES = ['Conference', 'Workshop', 'Seminar', 'Hackathon', 'Cultural', 'Sports', 'Meetup', 'Other']

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_RE = /^\+?[0-9]{7,15}$/ // same rule as the backend

// One validator per step, so each step is checked before moving on.
// The server re-checks everything.
const validators = [
  (form) => {
    const errors = {}
    if (form.name.trim().length < 3) errors.name = 'At least 3 characters'
    if (!form.event_date) errors.event_date = 'Choose a date'
    if (!form.start_time) errors.start_time = 'Choose a start time'
    if (!form.end_time) errors.end_time = 'Choose an end time'
    else if (form.start_time && form.end_time <= form.start_time) {
      errors.end_time = 'Must be after the start time'
    }
    return errors
  },
  (form) => {
    const errors = {}
    if (!form.venue.trim()) {
      errors.venue = form.mode === 'online' ? 'Enter the meeting link' : 'Enter the venue'
    }
    if (form.contact_email && !EMAIL_RE.test(form.contact_email)) errors.contact_email = 'Enter a valid email'
    if (form.contact_phone && !PHONE_RE.test(form.contact_phone)) {
      errors.contact_phone = '7–15 digits, optional leading +'
    }
    return errors
  },
  (form) => {
    const errors = {}
    for (const key of ['banner', 'logo']) {
      const problem = form[key] && checkImage(form[key])
      if (problem) errors[key] = problem
    }
    return errors
  },
]

export default function CreateEvent() {
  const { org } = useAuth()
  const navigate = useNavigate()
  const [step, setStep] = useState(0)
  const [form, setForm] = useState({
    name: '',
    description: '',
    category: '',
    event_date: '',
    start_time: '',
    end_time: '',
    mode: 'offline',
    venue: '',
    organizer_name: org.name,
    contact_email: org.email,
    contact_phone: org.phone,
    banner: null,
    logo: null,
  })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const isLastStep = step === STEPS.length - 1

  // Props shared by every text-like input.
  const bind = (key) => ({
    value: form[key],
    error: errors[key],
    onChange: (e) => setForm({ ...form, [key]: e.target.value }),
  })

  async function handleSubmit(e) {
    e.preventDefault()
    setServerError('')
    const found = validators[step](form)
    setErrors(found)
    if (Object.keys(found).length) return

    if (!isLastStep) {
      setStep(step + 1)
      return
    }

    setSubmitting(true)
    try {
      const { banner, logo, ...details } = form
      const [banner_url, logo_url] = await Promise.all([
        banner && uploadImage(banner),
        logo && uploadImage(logo),
      ])
      // Empty optional fields are sent as null.
      const body = Object.fromEntries(Object.entries(details).map(([k, v]) => [k, v.trim() || null]))
      const res = await api.post('/api/events', { ...body, banner_url, logo_url })
      navigate(`/events/${res.data.id}/page`) // next step: design the landing page
    } catch (err) {
      setServerError(errorMessage(err))
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <Link to="/dashboard" className="text-sm text-slate-500 hover:text-slate-900">
        ← Back to dashboard
      </Link>
      <h1 className="mb-6 mt-2 text-2xl font-semibold">Create event</h1>

      <StepIndicator current={step} />

      <form
        onSubmit={handleSubmit}
        noValidate
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
      >
        <Alert>{serverError}</Alert>

        {step === 0 && (
          <>
            <Input label="Event name" required placeholder="TechFest 2027" {...bind('name')} />
            <Textarea label="Description" placeholder="What is this event about?" {...bind('description')} />
            <Select label="Category" {...bind('category')}>
              <option value="">Choose a category</option>
              {CATEGORIES.map((category) => (
                <option key={category}>{category}</option>
              ))}
            </Select>
            <div className="grid gap-4 sm:grid-cols-3">
              <Input label="Date" type="date" required {...bind('event_date')} />
              <Input label="Start time" type="time" required {...bind('start_time')} />
              <Input label="End time" type="time" required {...bind('end_time')} />
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <Select label="Event type" required {...bind('mode')}>
              <option value="offline">In person</option>
              <option value="online">Online</option>
            </Select>
            <Input label={form.mode === 'online' ? 'Meeting link' : 'Venue'} required {...bind('venue')} />
            <Input label="Organizer name" {...bind('organizer_name')} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Contact email" type="email" {...bind('contact_email')} />
              <Input label="Contact phone" type="tel" {...bind('contact_phone')} />
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <p className="text-sm text-slate-500">Both images are optional. JPG, PNG or WEBP, up to 5 MB.</p>
            <ImageField
              label="Event banner"
              file={form.banner}
              error={errors.banner}
              onChange={(file) => setForm({ ...form, banner: file })}
              previewClass="h-40 w-full"
            />
            <ImageField
              label="Event logo"
              file={form.logo}
              error={errors.logo}
              onChange={(file) => setForm({ ...form, logo: file })}
              previewClass="h-20 w-20"
            />
          </>
        )}

        <div className="flex justify-between pt-2">
          <Button
            type="button"
            variant="secondary"
            disabled={step === 0 || submitting}
            onClick={() => {
              setErrors({})
              setServerError('')
              setStep(step - 1)
            }}
          >
            Back
          </Button>
          <Button type="submit" loading={submitting}>
            {isLastStep ? 'Create event' : 'Next'}
          </Button>
        </div>
      </form>
    </div>
  )
}

function StepIndicator({ current }) {
  return (
    <ol className="mb-4 flex gap-2">
      {STEPS.map((label, i) => (
        <li
          key={label}
          aria-current={i === current ? 'step' : undefined}
          className={`flex-1 border-t-4 pt-2 text-xs font-medium sm:text-sm ${
            i <= current ? 'border-indigo-600 text-indigo-700' : 'border-slate-200 text-slate-400'
          }`}
        >
          {i + 1}. {label}
        </li>
      ))}
    </ol>
  )
}

function ImageField({ label, file, error, onChange, previewClass }) {
  const [preview, setPreview] = useState(null)

  // Show the chosen file before it is uploaded, and free the memory afterwards.
  useEffect(() => {
    if (!file) return
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => {
      URL.revokeObjectURL(url)
      setPreview(null)
    }
  }, [file])

  return (
    <Field label={label} error={error}>
      {preview && <img src={preview} alt="" className={`mb-2 rounded-lg object-cover ${previewClass}`} />}
      <input
        type="file"
        accept={IMAGE_ACCEPT}
        onChange={(e) => onChange(e.target.files[0] || null)}
        className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-indigo-700"
      />
    </Field>
  )
}
