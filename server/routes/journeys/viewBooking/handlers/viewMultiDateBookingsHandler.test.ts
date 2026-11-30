import { AuditService } from '@ministryofjustice/hmpps-audit-client'
import type { Express } from 'express'
import request from 'supertest'
import * as cheerio from 'cheerio'
import { startOfToday } from 'date-fns'
import { appWithAllRoutes, user } from '../../../testutils/appSetup'
import Page from '../../../enumerator/page'
import { dropdownOptions, getByDataQa, getPageHeader } from '../../../testutils/cheerio'
import VideoLinkService from '../../../../services/videoLinkService'
import CourtsService from '../../../../services/courtsService'
import ProbationTeamsService from '../../../../services/probationTeamsService'
import { Court, ProbationTeam, ScheduleItem } from '../../../../@types/bookAVideoLinkApi/types'
import { PaginatedBookingsRequest } from '../../../../data/bookAVideoLinkApiClient'

jest.mock('@ministryofjustice/hmpps-audit-client')
jest.mock('../../../../services/courtsService')
jest.mock('../../../../services/probationTeamsService')
jest.mock('../../../../services/videoLinkService')

const auditService = new AuditService(null) as jest.Mocked<AuditService>
const courtsService = new CourtsService(null) as jest.Mocked<CourtsService>
const probationTeamsService = new ProbationTeamsService(null) as jest.Mocked<ProbationTeamsService>
const videoLinkService = new VideoLinkService(null, null) as jest.Mocked<VideoLinkService>

let app: Express

const appSetup = (journeySession = {}) => {
  app = appWithAllRoutes({
    services: { auditService, courtsService, probationTeamsService, videoLinkService },
    userSupplier: () => user,
    journeySessionSupplier: () => journeySession,
  })
}

beforeEach(() => {
  appSetup()

  courtsService.getUserPreferences.mockResolvedValue([
    { code: 'C1', description: 'Court 1' },
    { code: 'C2', description: 'Court 2' },
  ] as Court[])
  probationTeamsService.getUserPreferences.mockResolvedValue([
    { code: 'P1', description: 'Probation 1' },
    { code: 'P2', description: 'Probation 2' },
  ] as ProbationTeam[])
})

afterEach(() => {
  jest.resetAllMocks()
})

describe('GET', () => {
  it.each([
    ['Probation', 'probation'],
    ['Court', 'court'],
  ])(
    '%s journey - should render the default view page for multiple courts/teams where ordering defaults to agency, date and time',
    (_: string, journey: string) => {
      if (journey === 'court') {
        videoLinkService.getPaginatedMultipleAgenciesVideoLinkSchedules.mockResolvedValue(paginatedCourtSchedule)
      } else {
        videoLinkService.getPaginatedMultipleAgenciesVideoLinkSchedules.mockResolvedValue(paginatedProbationSchedule)
      }

      return request(app)
        .get(`/${journey}/view-booking`)
        .expect('Content-Type', /html/)
        .expect(res => {
          expect(auditService.logPageView).toHaveBeenCalledWith(Page.VIEW_MULTIPLE_DATES_BOOKINGS_PAGE, {
            who: user.username,
            correlationId: expect.any(String),
          })

          const $ = cheerio.load(res.text)
          const heading = getPageHeader($)
          const exportBookingsLink = getByDataQa($, 'export-bookings')
          const printBookingsLink = getByDataQa($, 'print-bookings')
          const agencyOptions = dropdownOptions($, 'agencyCode')

          expect(heading).toEqual('Video link bookings')
          expect(exportBookingsLink.length).toBe(1)
          expect(printBookingsLink.length).toBe(1)

          if (journey === 'probation') {
            expect(agencyOptions).toEqual(['ALL', 'P1', 'P2'])
            expect(courtsService.getUserPreferences).toHaveBeenCalledTimes(1)
            expect(probationTeamsService.getUserPreferences).toHaveBeenCalledTimes(2)

            const expected: PaginatedBookingsRequest = {
              agencyType: 'probation',
              agencyCodes: ['P1', 'P2'],
              fromDate: startOfToday(),
              toDate: startOfToday(),
              firstName: null,
              lastName: null,
              prisonerNumbers: null,
              hasCourtHearingLink: null,
              hasProbationOfficerDetails: null,
              pagination: { page: 0, size: 10, sort: ['probationTeamDescription', 'appointmentDate', 'startTime'] },
            }
            expect(videoLinkService.getPaginatedMultipleAgenciesVideoLinkSchedules).toHaveBeenCalledWith(expected, user)
          }

          if (journey === 'court') {
            expect(agencyOptions).toEqual(['ALL', 'C1', 'C2'])
            const expected: PaginatedBookingsRequest = {
              agencyType: 'court',
              agencyCodes: ['C1', 'C2'],
              fromDate: startOfToday(),
              toDate: startOfToday(),
              firstName: null,
              lastName: null,
              prisonerNumbers: null,
              hasCourtHearingLink: null,
              hasProbationOfficerDetails: null,
              pagination: { page: 0, size: 10, sort: ['courtDescription', 'appointmentDate', 'startTime'] },
            }
            expect(courtsService.getUserPreferences).toHaveBeenCalledTimes(2)
            expect(probationTeamsService.getUserPreferences).toHaveBeenCalledTimes(1)
            expect(videoLinkService.getPaginatedMultipleAgenciesVideoLinkSchedules).toHaveBeenCalledWith(expected, user)
          }
        })
    },
  )
  it.each([
    ['Probation', 'probation'],
    ['Court', 'court'],
  ])(
    '%s journey - should render the default view page for one court/team where ordering defaults to agency, date and time',
    (_: string, journey: string) => {
      if (journey === 'court') {
        courtsService.getUserPreferences.mockResolvedValue([{ code: 'C1', description: 'Court 1' }] as Court[])
        videoLinkService.getPaginatedMultipleAgenciesVideoLinkSchedules.mockResolvedValue(paginatedCourtSchedule)
      } else {
        probationTeamsService.getUserPreferences.mockResolvedValue([
          { code: 'P1', description: 'Probation 1' },
        ] as ProbationTeam[])
        videoLinkService.getPaginatedMultipleAgenciesVideoLinkSchedules.mockResolvedValue(paginatedProbationSchedule)
      }

      return request(app)
        .get(`/${journey}/view-booking`)
        .expect('Content-Type', /html/)
        .expect(res => {
          expect(auditService.logPageView).toHaveBeenCalledWith(Page.VIEW_MULTIPLE_DATES_BOOKINGS_PAGE, {
            who: user.username,
            correlationId: expect.any(String),
          })

          const $ = cheerio.load(res.text)
          const heading = getPageHeader($)
          const exportBookingsLink = getByDataQa($, 'export-bookings')
          const printBookingsLink = getByDataQa($, 'print-bookings')
          const agencyOptions = dropdownOptions($, 'agencyCode')

          expect(heading).toEqual('Video link bookings')
          expect(exportBookingsLink.length).toBe(1)
          expect(printBookingsLink.length).toBe(1)

          if (journey === 'probation') {
            expect(agencyOptions).toEqual(['P1'])
            expect(courtsService.getUserPreferences).toHaveBeenCalledTimes(1)
            expect(probationTeamsService.getUserPreferences).toHaveBeenCalledTimes(2)

            const expected: PaginatedBookingsRequest = {
              agencyType: 'probation',
              agencyCodes: ['P1'],
              fromDate: startOfToday(),
              toDate: startOfToday(),
              firstName: null,
              lastName: null,
              prisonerNumbers: null,
              hasCourtHearingLink: null,
              hasProbationOfficerDetails: null,
              pagination: { page: 0, size: 10, sort: ['probationTeamDescription', 'appointmentDate', 'startTime'] },
            }
            expect(videoLinkService.getPaginatedMultipleAgenciesVideoLinkSchedules).toHaveBeenCalledWith(expected, user)
          }

          if (journey === 'court') {
            expect(agencyOptions).toEqual(['C1'])
            const expected: PaginatedBookingsRequest = {
              agencyType: 'court',
              agencyCodes: ['C1'],
              fromDate: startOfToday(),
              toDate: startOfToday(),
              firstName: null,
              lastName: null,
              prisonerNumbers: null,
              hasCourtHearingLink: null,
              hasProbationOfficerDetails: null,
              pagination: { page: 0, size: 10, sort: ['courtDescription', 'appointmentDate', 'startTime'] },
            }
            expect(courtsService.getUserPreferences).toHaveBeenCalledTimes(2)
            expect(probationTeamsService.getUserPreferences).toHaveBeenCalledTimes(1)
            expect(videoLinkService.getPaginatedMultipleAgenciesVideoLinkSchedules).toHaveBeenCalledWith(expected, user)
          }
        })
    },
  )

  it.each([
    ['Probation', 'probation', 'AGENCY_DATE_TIME', ['probationTeamDescription', 'appointmentDate', 'startTime']],
    ['Probation', 'probation', 'DATE_TIME', ['appointmentDate', 'startTime']],
    ['Court', 'court', 'AGENCY_DATE_TIME', ['courtDescription', 'appointmentDate', 'startTime']],
    ['Court', 'court', 'DATE_TIME', ['appointmentDate', 'startTime']],
  ])(
    '%s journey - should render the default sorted view page',
    (_: string, journey: string, sortBy: string, sortFields: string[]) => {
      if (journey === 'court') {
        videoLinkService.getPaginatedMultipleAgenciesVideoLinkSchedules.mockResolvedValue(paginatedCourtSchedule)
      } else {
        videoLinkService.getPaginatedMultipleAgenciesVideoLinkSchedules.mockResolvedValue(paginatedProbationSchedule)
      }

      return request(app)
        .get(`/${journey}/view-booking?sort=${sortBy}`)
        .expect('Content-Type', /html/)
        .expect(res => {
          expect(auditService.logPageView).toHaveBeenCalledWith(Page.VIEW_MULTIPLE_DATES_BOOKINGS_PAGE, {
            who: user.username,
            correlationId: expect.any(String),
          })

          const $ = cheerio.load(res.text)
          const heading = getPageHeader($)
          const exportBookingsLink = getByDataQa($, 'export-bookings')
          const printBookingsLink = getByDataQa($, 'print-bookings')

          expect(heading).toEqual('Video link bookings')
          expect(exportBookingsLink.length).toBe(1)
          expect(printBookingsLink.length).toBe(1)

          if (journey === 'probation') {
            const expected: PaginatedBookingsRequest = {
              agencyType: 'probation',
              agencyCodes: ['P1', 'P2'],
              fromDate: startOfToday(),
              toDate: startOfToday(),
              firstName: null,
              lastName: null,
              prisonerNumbers: null,
              hasCourtHearingLink: null,
              hasProbationOfficerDetails: null,
              pagination: { page: 0, size: 10, sort: sortFields },
            }
            expect(courtsService.getUserPreferences).toHaveBeenCalledTimes(1)
            expect(probationTeamsService.getUserPreferences).toHaveBeenCalledTimes(2)
            expect(videoLinkService.getPaginatedMultipleAgenciesVideoLinkSchedules).toHaveBeenCalledWith(expected, user)
          }

          if (journey === 'court') {
            const expected: PaginatedBookingsRequest = {
              agencyType: 'court',
              agencyCodes: ['C1', 'C2'],
              fromDate: startOfToday(),
              toDate: startOfToday(),
              firstName: null,
              lastName: null,
              prisonerNumbers: null,
              hasCourtHearingLink: null,
              hasProbationOfficerDetails: null,
              pagination: { page: 0, size: 10, sort: sortFields },
            }
            expect(courtsService.getUserPreferences).toHaveBeenCalledTimes(2)
            expect(probationTeamsService.getUserPreferences).toHaveBeenCalledTimes(1)
            expect(videoLinkService.getPaginatedMultipleAgenciesVideoLinkSchedules).toHaveBeenCalledWith(expected, user)
          }
        })
    },
  )

  it.each([
    ['Probation', 'probation'],
    ['Court', 'court'],
  ])('%s journey - should not show download and print links when no bookings', (_: string, journey: string) => {
    videoLinkService.getPaginatedMultipleAgenciesVideoLinkSchedules.mockResolvedValue(paginatedEmptySchedule)

    return request(app)
      .get(`/${journey}/view-booking`)
      .expect('Content-Type', /html/)
      .expect(res => {
        expect(auditService.logPageView).toHaveBeenCalledWith(Page.VIEW_MULTIPLE_DATES_BOOKINGS_PAGE, {
          who: user.username,
          correlationId: expect.any(String),
        })

        const $ = cheerio.load(res.text)
        const heading = getPageHeader($)
        const exportBookingsLink = getByDataQa($, 'export-bookings')
        const printBookingsLink = getByDataQa($, 'print-bookings')

        expect(heading).toEqual('Video link bookings')
        expect(exportBookingsLink.length).toBe(0)
        expect(printBookingsLink.length).toBe(0)

        if (journey === 'probation') {
          const expected: PaginatedBookingsRequest = {
            agencyType: 'probation',
            agencyCodes: ['P1', 'P2'],
            fromDate: startOfToday(),
            toDate: startOfToday(),
            firstName: null,
            lastName: null,
            prisonerNumbers: null,
            hasCourtHearingLink: null,
            hasProbationOfficerDetails: null,
            pagination: { page: 0, size: 10, sort: ['probationTeamDescription', 'appointmentDate', 'startTime'] },
          }
          expect(courtsService.getUserPreferences).toHaveBeenCalledTimes(1)
          expect(probationTeamsService.getUserPreferences).toHaveBeenCalledTimes(2)
          expect(videoLinkService.getPaginatedMultipleAgenciesVideoLinkSchedules).toHaveBeenCalledWith(expected, user)
        }

        if (journey === 'court') {
          const expected: PaginatedBookingsRequest = {
            agencyType: 'court',
            agencyCodes: ['C1', 'C2'],
            fromDate: startOfToday(),
            toDate: startOfToday(),
            firstName: null,
            lastName: null,
            prisonerNumbers: null,
            hasCourtHearingLink: null,
            hasProbationOfficerDetails: null,
            pagination: { page: 0, size: 10, sort: ['courtDescription', 'appointmentDate', 'startTime'] },
          }
          expect(courtsService.getUserPreferences).toHaveBeenCalledTimes(2)
          expect(probationTeamsService.getUserPreferences).toHaveBeenCalledTimes(1)
          expect(videoLinkService.getPaginatedMultipleAgenciesVideoLinkSchedules).toHaveBeenCalledWith(expected, user)
        }
      })
  })

  it.each([
    ['Probation', 'probation officer details', 'probation'],
    ['Court', 'hearing links', 'court'],
  ])('%s journey - should show tags for missing %s', (_: string, _1: string, journey: string) => {
    if (journey === 'court') {
      videoLinkService.getPaginatedMultipleAgenciesVideoLinkSchedules.mockResolvedValue(paginatedCourtSchedule)
    } else {
      videoLinkService.getPaginatedMultipleAgenciesVideoLinkSchedules.mockResolvedValue(paginatedProbationSchedule)
    }

    return request(app)
      .get(`/${journey}/view-booking`)
      .expect('Content-Type', /html/)
      .expect(res => {
        expect(auditService.logPageView).toHaveBeenCalledWith(Page.VIEW_MULTIPLE_DATES_BOOKINGS_PAGE, {
          who: user.username,
          correlationId: expect.any(String),
        })

        const $ = cheerio.load(res.text)
        const heading = getPageHeader($)
        const exportBookingsLink = getByDataQa($, 'export-bookings')
        const printBookingsLink = getByDataQa($, 'print-bookings')
        const missingTags = getByDataQa($, journey === 'court' ? 'court-missing-tag' : 'probation-missing-tag')
        const agencyOptions = dropdownOptions($, 'agencyCode')

        expect(heading).toEqual('Video link bookings')
        expect(exportBookingsLink.length).toBe(1)
        expect(printBookingsLink.length).toBe(1)

        if (journey === 'probation') {
          expect(agencyOptions).toEqual(['ALL', 'P1', 'P2'])
          expect(missingTags.length).toBe(1)
          expect(courtsService.getUserPreferences).toHaveBeenCalledTimes(1)
          expect(probationTeamsService.getUserPreferences).toHaveBeenCalledTimes(2)

          const expected: PaginatedBookingsRequest = {
            agencyType: 'probation',
            agencyCodes: ['P1', 'P2'],
            fromDate: startOfToday(),
            toDate: startOfToday(),
            firstName: null,
            lastName: null,
            prisonerNumbers: null,
            hasCourtHearingLink: null,
            hasProbationOfficerDetails: null,
            pagination: { page: 0, size: 10, sort: ['probationTeamDescription', 'appointmentDate', 'startTime'] },
          }
          expect(videoLinkService.getPaginatedMultipleAgenciesVideoLinkSchedules).toHaveBeenCalledWith(expected, user)
        }

        if (journey === 'court') {
          expect(agencyOptions).toEqual(['ALL', 'C1', 'C2'])
          expect(missingTags.length).toBe(1)
          expect(courtsService.getUserPreferences).toHaveBeenCalledTimes(2)
          expect(probationTeamsService.getUserPreferences).toHaveBeenCalledTimes(1)

          const expected: PaginatedBookingsRequest = {
            agencyType: 'court',
            agencyCodes: ['C1', 'C2'],
            fromDate: startOfToday(),
            toDate: startOfToday(),
            firstName: null,
            lastName: null,
            prisonerNumbers: null,
            hasCourtHearingLink: null,
            hasProbationOfficerDetails: null,
            pagination: { page: 0, size: 10, sort: ['courtDescription', 'appointmentDate', 'startTime'] },
          }
          expect(videoLinkService.getPaginatedMultipleAgenciesVideoLinkSchedules).toHaveBeenCalledWith(expected, user)
        }
      })
  })

  const paginatedEmptySchedule = {
    content: [] as ScheduleItem[],
    page: {
      size: 0,
      number: 0,
      totalElements: 0,
      totalPages: 0,
    },
  }

  const videoLinkCourtSchedule = [
    {
      videoBookingId: 1,
      prisonAppointmentId: 1,
      bookingType: 'COURT',
      statusCode: 'ACTIVE',
      createdByPrison: 'false',
      courtId: 1,
      courtCode: 'ABECV',
      courtDescription: 'Aberystwyth Crown',
      hearingType: 'APPEAL',
      hearingTypeDescription: 'Appeal Hearing',
      prisonCode: 'HEI',
      prisonName: 'HMP Hewell',
      prisonerNumber: 'A1234AA',
      appointmentType: 'VLB_COURT_MAIN',
      appointmentTypeDescription: 'Video link - Court hearing',
      prisonLocDesc: 'Location 1',
      dpsLocationId: 'xxx-yyy-zzz',
      appointmentDate: '2024-04-20',
      startTime: '10:00',
      endTime: '10:30',
      createdTime: '2024-04-20 10:14:00',
      createdBy: 'TEST',
      prisonerName: 'Joe Bloggs',
      prisonLocationDescription: 'Wing A',
    } as unknown as ScheduleItem,
    {
      videoBookingId: 2,
      prisonAppointmentId: 2,
      bookingType: 'COURT',
      statusCode: 'ACTIVE',
      createdByPrison: 'false',
      courtId: 1,
      courtCode: 'ABECV',
      courtDescription: 'Aberystwyth Crown',
      hearingType: 'APPEAL',
      hearingTypeDescription: 'Appeal Hearing',
      prisonCode: 'NHI',
      prisonName: 'HMP New Hall',
      prisonerNumber: 'A1234AA',
      appointmentType: 'VLB_COURT_MAIN',
      appointmentTypeDescription: 'Video link - Court hearing',
      prisonLocDesc: 'Location 1',
      dpsLocationId: 'xxx-yyy-zzz',
      appointmentDate: '2024-04-20',
      startTime: '11:00',
      endTime: '11:30',
      createdTime: '2024-04-20 10:14:00',
      createdBy: 'TEST',
      prisonerName: 'Joe Bloggs',
      prisonLocationDescription: 'Wing A',
      videoUrl: 'https://example.com',
    } as unknown as ScheduleItem,
    {
      videoBookingId: 3,
      prisonAppointmentId: 3,
      bookingType: 'COURT',
      statusCode: 'ACTIVE',
      createdByPrison: 'false',
      courtId: 1,
      courtCode: 'ABECV',
      courtDescription: 'Aberystwyth Crown',
      hearingType: 'APPEAL',
      hearingTypeDescription: 'Appeal Hearing',
      prisonCode: 'NHI',
      prisonName: 'HMP New Hall',
      prisonerNumber: 'A1234AA',
      appointmentType: 'VLB_COURT_MAIN',
      appointmentTypeDescription: 'Video link - Court hearing',
      prisonLocDesc: 'Location 1',
      dpsLocationId: 'xxx-yyy-zzz',
      appointmentDate: '2024-04-20',
      startTime: '12:00',
      endTime: '12:30',
      createdTime: '2024-04-20 10:14:00',
      createdBy: 'TEST',
      prisonerName: 'Joe Bloggs',
      prisonLocationDescription: 'Wing A',
      hmctsNumber: '1234',
    } as unknown as ScheduleItem,
  ]

  const paginatedCourtSchedule = {
    content: videoLinkCourtSchedule,
    page: {
      size: 0,
      number: 0,
      totalElements: 0,
      totalPages: 0,
    },
  }

  const videoLinkProbationSchedule = [
    {
      videoBookingId: 1,
      prisonAppointmentId: 1,
      bookingType: 'PROBATION',
      probationTeamId: 1,
      probationTeamCode: 'P1',
      probationTeamDescription: 'Probation 1',
      probationMeetingType: 'PSR',
      probationMeetingTypeDescription: 'Pre-sentence report',
      statusCode: 'ACTIVE',
      createdByPrison: 'false',
      prisonCode: 'HEI',
      prisonName: 'HMP Hewell',
      prisonerNumber: 'A1234AA',
      appointmentType: 'VLB_PROBATION',
      appointmentTypeDescription: 'Video link - Probation meeting',
      prisonLocDesc: 'Location 1',
      dpsLocationId: 'xxx-yyy-zzz',
      appointmentDate: '2024-04-20',
      startTime: '10:00',
      endTime: '10:30',
      createdTime: '2024-04-20 10:14:00',
      createdBy: 'TEST',
      prisonerName: 'Joe Bloggs',
      prisonLocationDescription: 'Wing A',
      probationOfficerEmailAddress: 'name@example.com',
      probationOfficerName: 'name',
    } as unknown as ScheduleItem,
    {
      videoBookingId: 2,
      prisonAppointmentId: 2,
      bookingType: 'PROBATION',
      probationTeamId: 1,
      probationTeamCode: 'P1',
      probationTeamDescription: 'Probation 1',
      probationMeetingType: 'RR',
      probationMeetingTypeDescription: 'Recall report',
      statusCode: 'ACTIVE',
      createdByPrison: 'false',
      prisonCode: 'NHI',
      prisonName: 'HMP New Hall',
      prisonerNumber: 'A1234AA',
      appointmentType: 'VLB_PROBATION',
      appointmentTypeDescription: 'Video link - Probation meeting',
      prisonLocDesc: 'Location 1',
      dpsLocationId: 'xxx-yyy-zzz',
      appointmentDate: '2024-04-20',
      startTime: '11:00',
      endTime: '11:30',
      createdTime: '2024-04-20 10:14:00',
      createdBy: 'TEST',
      prisonerName: 'Joe Bloggs',
      prisonLocationDescription: 'Wing A',
    } as unknown as ScheduleItem,
  ]

  const paginatedProbationSchedule = {
    content: videoLinkProbationSchedule,
    page: {
      size: 0,
      number: 0,
      totalElements: 0,
      totalPages: 0,
    },
  }
})
