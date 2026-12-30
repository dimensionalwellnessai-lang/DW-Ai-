# DWAI static whole-app surface inventory

Generated reproducibly by `node scripts/audit-dwai-inventory.mjs`. This is a source census, not a claim of live functionality, safety, reachability, or unused code. Source line references refer to this revision. No records, credentials, or external services were read. Dynamic paths, indirect imports, conditional flags, nested routes and generated UI need separate runtime evidence.

- 124 declared JSX route entries (124 unique paths); 20 explicit redirect entries.
- 71 route registry entries (71 unique paths).
- 107 page modules (excluding test files).
- 1003 API declaration candidates, including dynamic path expressions and potential legacy modules; 316 repeated literal method/path groups.
- 183 directly declared PostgreSQL tables in shared/schema.ts.

## Client route map
| Path | Surface or redirect | Source |
| --- | --- | --- |
| / | {HomeRedirect} | client/src/App.tsx:386 |
| /chat | Redirect → /talk | client/src/App.tsx:389 |
| /body-scan | Redirect → /talk?bodyScan=1 | client/src/App.tsx:390 |
| /talk | {TalkItOutPage} | client/src/App.tsx:391 |
| /today | Redirect → /command-center | client/src/App.tsx:392 |
| /login | {LoginPage} | client/src/App.tsx:393 |
| /reset-password | {ResetPasswordPage} | client/src/App.tsx:394 |
| /account/delete | {AccountDeletePage} | client/src/App.tsx:395 |
| /welcome | Redirect → /voice-onboarding | client/src/App.tsx:396 |
| /voice-onboarding | {VoiceOnboardingPage} | client/src/App.tsx:397 |
| /welcome-back | {WelcomeBackPage} | client/src/App.tsx:398 |
| /role-map | {RoleMapPage} | client/src/App.tsx:399 |
| /community | {CommunityPage} | client/src/App.tsx:400 |
| /community/b/:slug | {CommunityPage} | client/src/App.tsx:401 |
| /community/p/:id | {CommunityPage} | client/src/App.tsx:402 |
| /my-level | {MyLevelPage} | client/src/App.tsx:403 |
| /group-challenges | {GroupChallengesPage} | client/src/App.tsx:404 |
| /group-challenges/:id | {GroupChallengesPage} | client/src/App.tsx:405 |
| /paywall | {PaywallPage} | client/src/App.tsx:406 |
| /upgrade | {PaywallPage} | client/src/App.tsx:407 |
| /subscription | {SubscriptionPage} | client/src/App.tsx:408 |
| /checkout | {CheckoutPage} | client/src/App.tsx:409 |
| /enhanced-onboarding | Redirect → /voice-onboarding | client/src/App.tsx:411 |
| /onboarding | {LifeSystemOnboardingPage} | client/src/App.tsx:412 |
| /life-system/document | {LifeSystemDocumentPage} | client/src/App.tsx:413 |
| /life-system/pillar/:id | {LifeSystemPillarDetailPage} | client/src/App.tsx:414 |
| /life-system/project/:id | {LifeSystemProjectDetailPage} | client/src/App.tsx:415 |
| /life-system | Redirect → /life-blueprint | client/src/App.tsx:419 |
| /life-dashboard | Redirect → /life-blueprint | client/src/App.tsx:424 |
| /life-dimensions | Redirect → /zones | client/src/App.tsx:425 |
| /switchboard/intake | {SwitchboardIntakePage} | client/src/App.tsx:428 |
| /switchboard | Redirect → /life-blueprint | client/src/App.tsx:429 |
| /switch/:id | {SwitchTrainingPage} | client/src/App.tsx:430 |
| /dimension/:id | {DimensionOverviewPage} | client/src/App.tsx:431 |
| /body | Redirect → /habits | client/src/App.tsx:432 |
| /home | Redirect → /command-center | client/src/App.tsx:433 |
| /my-life | {MyLifePage} | client/src/App.tsx:435 |
| /guidance | {GuidancePage} | client/src/App.tsx:436 |
| /guidance/conversations | {GuidanceConversationsPage} | client/src/App.tsx:437 |
| /tools | {ToolsPage} | client/src/App.tsx:438 |
| /profile | Redirect → /profile/progress | client/src/App.tsx:439 |
| /command-center | {HomeCommandCenter} | client/src/App.tsx:440 |
| /life-system-import | {LifeSystemImportPage} | client/src/App.tsx:441 |
| /life-blueprint/dimensions | {LifeBlueprintV2Page} | client/src/App.tsx:448 |
| /life-blueprint | {LifeSystemPage} | client/src/App.tsx:449 |
| /life-blueprint-v2 | Redirect → /life-blueprint/dimensions | client/src/App.tsx:450 |
| /insights | {InsightsDashboard} | client/src/App.tsx:451 |
| /wellness-preferences | {WellnessPreferencesPage} | client/src/App.tsx:452 |
| /values-rules-profile | {ValuesRulesProfilePage} | client/src/App.tsx:453 |
| /dw-learns | {DwLearnsPage} | client/src/App.tsx:454 |
| /tracking | {TrackingPage} | client/src/App.tsx:455 |
| /goals | {GoalsPage} | client/src/App.tsx:456 |
| /habits | {HabitsPage} | client/src/App.tsx:457 |
| /accountability | {AccountabilityPage} | client/src/App.tsx:458 |
| /accountability/settings | {AccountabilitySettingsPage} | client/src/App.tsx:459 |
| /accountability/accept-invite/:token | {AcceptInvitePage} | client/src/App.tsx:460 |
| /plan | Redirect → /my-plan | client/src/App.tsx:461 |
| /profile/progress | {MyProgressPage} | client/src/App.tsx:462 |
| /admin/analytics | {AdminAnalyticsPage} | client/src/App.tsx:463 |
| /mood-tracker | {MoodTrackerPage} | client/src/App.tsx:464 |
| /voice | {VoiceModePage} | client/src/App.tsx:465 |
| /day/start | {DayStartPage} | client/src/App.tsx:466 |
| /calendar/manage | {CalendarPlansPage} | client/src/App.tsx:469 |
| /calendar/schedule | {CalendarSchedulePage} | client/src/App.tsx:470 |
| /calendar/month | Redirect → legacyCalendarMonthHref(search) | client/src/App.tsx:472 |
| /calendar | {CalendarMonthPage} | client/src/App.tsx:473 |
| /daily-schedule | {DailySchedulePage} | client/src/App.tsx:474 |
| /week-schedule | {WeekSchedulePage} | client/src/App.tsx:475 |
| /workout | {WorkoutPage} | client/src/App.tsx:476 |
| /my-plan | {MyPlanPage} | client/src/App.tsx:477 |
| /workout/analytics | {WorkoutAnalyticsPage} | client/src/App.tsx:478 |
| /health-data | {HealthDataPage} | client/src/App.tsx:479 |
| /wearable-manager | {WearableManagerPage} | client/src/App.tsx:480 |
| /recovery | {RecoveryPage} | client/src/App.tsx:481 |
| /spiritual | {SpiritualPage} | client/src/App.tsx:482 |
| /cosmic-insights | {AstrologyPage} | client/src/App.tsx:483 |
| /astrology | Redirect → /cosmic-insights | client/src/App.tsx:484 |
| /cosmic | {CosmicHubPage} | client/src/App.tsx:485 |
| /feed | {FeedPage} | client/src/App.tsx:486 |
| /browse | Redirect → /feed | client/src/App.tsx:487 |
| /energy-transmutation | {EnergyTransmutationPage} | client/src/App.tsx:488 |
| /library | {LibraryPage} | client/src/App.tsx:489 |
| /zones/:zoneId | {ZoneDetailPage} | client/src/App.tsx:491 |
| /zones | {ZonesPage} | client/src/App.tsx:492 |
| /relationships | {RelationshipsPage} | client/src/App.tsx:493 |
| /challenges | {ChallengesPage} | client/src/App.tsx:495 |
| /routines/templates/:templateId | {RoutineTemplateDetailPage} | client/src/App.tsx:497 |
| /routines/:id | {RoutineDetailPage} | client/src/App.tsx:498 |
| /routines | {RoutinesPage} | client/src/App.tsx:499 |
| /meal-prep | {MealPrepPage} | client/src/App.tsx:500 |
| /shopping-list | {ShoppingListPage} | client/src/App.tsx:501 |
| /cook-session | {CookSessionPage} | client/src/App.tsx:502 |
| /finances | {FinancesPage} | client/src/App.tsx:503 |
| /feedback | {FeedbackPage} | client/src/App.tsx:504 |
| /weekly-checkin | {WeeklyCheckinPage} | client/src/App.tsx:505 |
| /journal | {JournalPage} | client/src/App.tsx:506 |
| /action-center | {ActionCenterPage} | client/src/App.tsx:507 |
| /settings | {SettingsPage} | client/src/App.tsx:508 |
| /app-tour | {AppTourPage} | client/src/App.tsx:510 |
| /tours-hub | {ToursHubPage} | client/src/App.tsx:511 |
| /plans | {PlansPage} | client/src/App.tsx:513 |
| /plans/:planId | {PlanDetailPage} | client/src/App.tsx:514 |
| /projects | {ProjectsPage} | client/src/App.tsx:515 |
| /plan-builder | Redirect → /plans | client/src/App.tsx:516 |
| /elevation-plan | {ElevationPlanPage} | client/src/App.tsx:517 |
| /plan-history | Redirect → /elevation-plan?tab=history | client/src/App.tsx:518 |
| /weekly-review | {WeeklyReviewPage} | client/src/App.tsx:519 |
| /schedule-review/:draftId | {ScheduleReviewPage} | client/src/App.tsx:520 |
| /tasks | {TasksPage} | client/src/App.tsx:521 |
| /import | {ImportPage} | client/src/App.tsx:522 |
| /imports/new | {ImportsNewPage} | client/src/App.tsx:523 |
| /imports | {ImportsPage} | client/src/App.tsx:524 |
| /export/:planId | {ExportPage} | client/src/App.tsx:525 |
| /systems | Redirect → /life-blueprint | client/src/App.tsx:529 |
| /systems/training | {TrainingSystemPage} | client/src/App.tsx:530 |
| /systems/wake-up | {WakeUpSystemPage} | client/src/App.tsx:531 |
| /systems/wind-down | {WindDownSystemPage} | client/src/App.tsx:532 |
| /blueprint | {BlueprintPage} | client/src/App.tsx:533 |
| /expand-my-week | {ExpandMyWeekPage} | client/src/App.tsx:534 |
| /dev/routes | {DevRoutesPage} | client/src/App.tsx:536 |
| /shared-attention | {SharedAttentionPage} | client/src/App.tsx:538 |
| /privacy-terms | {PrivacyTermsPage} | client/src/App.tsx:539 |
| /support/report | {SupportReportPage} | client/src/App.tsx:540 |
| /404 | {NotFound404Page} | client/src/App.tsx:541 |

## Registry entries, including hidden/flagged paths
| Path | Label | Type | Visibility | Source |
| --- | --- | --- | --- | --- |
| / | AI Chat | page | primary; enabled=true | client/src/routes/registry.ts:58 |
| /login | Login | page | enabled=true | client/src/routes/registry.ts:79 |
| /reset-password | Reset Password | page | enabled=true | client/src/routes/registry.ts:89 |
| /welcome | Welcome | page | enabled=true | client/src/routes/registry.ts:99 |
| /voice-onboarding | Voice Onboarding | page | enabled=true | client/src/routes/registry.ts:108 |
| /subscription | Subscription | page | enabled=true | client/src/routes/registry.ts:119 |
| /life-dashboard | Life Blueprint | page | primary; enabled=true | client/src/routes/registry.ts:130 |
| /life-dimensions | Life Dimensions | page | primary; enabled=true | client/src/routes/registry.ts:142 |
| /switchboard | Life Switchboard | page | primary; enabled=false | client/src/routes/registry.ts:155 |
| /plan | My Plan | page | primary; enabled=true | client/src/routes/registry.ts:168 |
| /profile/progress | My Progress | page | bottom; enabled=true | client/src/routes/registry.ts:181 |
| /admin/analytics | Admin Analytics | page | enabled=true | client/src/routes/registry.ts:193 |
| /command-center | Today | page | primary; enabled=true | client/src/routes/registry.ts:207 |
| /life-blueprint | Life Blueprint | page | primary; enabled=true | client/src/routes/registry.ts:220 |
| /tracking | Tracking | page | primary; enabled=true | client/src/routes/registry.ts:233 |
| /calendar/month | Plan | page | primary; enabled=true | client/src/routes/registry.ts:247 |
| /week-schedule | Week Overview | page | calendar; enabled=true | client/src/routes/registry.ts:260 |
| /daily-schedule | Daily Schedule | page | calendar; enabled=true | client/src/routes/registry.ts:274 |
| /calendar | Week | page | calendar; enabled=true | client/src/routes/registry.ts:287 |
| /calendar/schedule | Schedule | page | calendar; enabled=true | client/src/routes/registry.ts:300 |
| /workout | Workouts | page | primary; enabled=true | client/src/routes/registry.ts:314 |
| /recovery | Recovery | page | primary; enabled=true | client/src/routes/registry.ts:331 |
| /meal-prep | Nutrition | page | primary; enabled=true | client/src/routes/registry.ts:346 |
| /shopping-list | Shopping List | page | primary; enabled=true | client/src/routes/registry.ts:363 |
| /cook-session | Cook Session | page | primary; enabled=true | client/src/routes/registry.ts:375 |
| /routines | Routines | page | primary; enabled=true | client/src/routes/registry.ts:392 |
| /action-center | Action Center | page | more; enabled=true | client/src/routes/registry.ts:406 |
| /journal | Journal | page | bottom; enabled=true | client/src/routes/registry.ts:419 |
| /energy-transmutation | Energy Transmutation | page | more; enabled=true | client/src/routes/registry.ts:431 |
| /spiritual | Meditation | page | primary; enabled=true | client/src/routes/registry.ts:443 |
| /feed | Feed | page | bottom; enabled=true | client/src/routes/registry.ts:455 |
| /shared-attention | Shared Attention | page | flag=sharedAttention; enabled=true | client/src/routes/registry.ts:467 |
| /browse | Browse | page | bottom; enabled=true | client/src/routes/registry.ts:478 |
| /library | Library | page | more; enabled=true | client/src/routes/registry.ts:491 |
| /relationships | Relationships | page | primary; enabled=true | client/src/routes/registry.ts:504 |
| /plans | Plans | page | more; enabled=true | client/src/routes/registry.ts:517 |
| /plans/:planId | Plan Detail | page | enabled=true | client/src/routes/registry.ts:532 |
| /plan-builder | Plan Builder | generator | enabled=true | client/src/routes/registry.ts:548 |
| /elevation-plan | Elevation Plan | page | more; flag=ELEVATION_PLAN; enabled=true | client/src/routes/registry.ts:562 |
| /weekly-review | Weekly Review | page | more; flag=WEEKLY_REVIEW; enabled=true | client/src/routes/registry.ts:580 |
| /expand-my-week | Expand My Week | generator | more; flag=ELEVATION_PLAN; enabled=true | client/src/routes/registry.ts:594 |
| /schedule-review/:draftId | Suggested Schedule | page | enabled=true | client/src/routes/registry.ts:607 |
| /tasks | Tasks | page | more; enabled=true | client/src/routes/registry.ts:624 |
| /talk | Talk to DW | page | bottom; enabled=true | client/src/routes/registry.ts:637 |
| /challenges | Challenges | page | more; enabled=true | client/src/routes/registry.ts:650 |
| /group-challenges | Group Challenges | page | more; enabled=true | client/src/routes/registry.ts:662 |
| /community | Community | page | more; enabled=true | client/src/routes/registry.ts:674 |
| /my-level | My Level | page | more; enabled=true | client/src/routes/registry.ts:686 |
| /role-map | Role Map | page | more; enabled=true | client/src/routes/registry.ts:698 |
| /finances | Finances | page | more; enabled=true | client/src/routes/registry.ts:710 |
| /cosmic-insights | Cosmic Insights | page | more; enabled=true | client/src/routes/registry.ts:722 |
| /cosmic | Cosmic Hub | page | more; enabled=true | client/src/routes/registry.ts:734 |
| /systems | Systems Hub | page | more; enabled=true | client/src/routes/registry.ts:746 |
| /systems/training | Movement Practice | page | enabled=true | client/src/routes/registry.ts:758 |
| /systems/wake-up | Morning Anchor | page | enabled=true | client/src/routes/registry.ts:769 |
| /systems/wind-down | Evening Transition | page | enabled=true | client/src/routes/registry.ts:780 |
| /blueprint | Blueprint | page | enabled=true | client/src/routes/registry.ts:791 |
| /import | Import | page | more; enabled=true | client/src/routes/registry.ts:802 |
| /imports | Imported chats | page | enabled=true | client/src/routes/registry.ts:814 |
| /imports/new | Import a chat | page | enabled=true | client/src/routes/registry.ts:824 |
| /export/:planId | Export | page | enabled=true | client/src/routes/registry.ts:834 |
| /weekly-checkin | Beta Feedback | page | more; enabled=true | client/src/routes/registry.ts:846 |
| /feedback | Feedback | page | more; enabled=true | client/src/routes/registry.ts:858 |
| /support/report | Report a Problem | page | enabled=true | client/src/routes/registry.ts:870 |
| /settings | Settings | page | more; enabled=true | client/src/routes/registry.ts:881 |
| /values-rules-profile | Values & Rules | page | enabled=true | client/src/routes/registry.ts:893 |
| /dw-learns | What DW Learned | page | enabled=true | client/src/routes/registry.ts:903 |
| /app-tour | App Tour | page | more; enabled=true | client/src/routes/registry.ts:913 |
| /dev/routes | Route Audit | dev | enabled=true | client/src/routes/registry.ts:926 |
| /guidance/conversations | Learning Threads | page | enabled=true | client/src/routes/registry.ts:936 |
| /404 | Not Found | page | enabled=true | client/src/routes/registry.ts:946 |

## Registry / router differences (investigate, do not remove)
Registry-only: none
Router-only: /chat, /body-scan, /today, /account/delete, /welcome-back, /community/b/:slug, /community/p/:id, /group-challenges/:id, /paywall, /upgrade, /checkout, /enhanced-onboarding, /onboarding, /life-system/document, /life-system/pillar/:id, /life-system/project/:id, /life-system, /switchboard/intake, /switch/:id, /dimension/:id, /body, /home, /my-life, /guidance, /tools, /profile, /life-system-import, /life-blueprint/dimensions, /life-blueprint-v2, /insights, /wellness-preferences, /goals, /habits, /accountability, /accountability/settings, /accountability/accept-invite/:token, /mood-tracker, /voice, /day/start, /calendar/manage, /my-plan, /workout/analytics, /health-data, /wearable-manager, /astrology, /zones/:zoneId, /zones, /routines/templates/:templateId, /routines/:id, /tours-hub, /projects, /plan-history, /privacy-terms

## All page modules
| Module | Literal direct App import |
| --- | --- |
| client/src/pages/accept-invite.tsx | Found |
| client/src/pages/account-delete.tsx | Found |
| client/src/pages/accountability-settings.tsx | Found |
| client/src/pages/accountability.tsx | Found |
| client/src/pages/action-center.tsx | Found |
| client/src/pages/admin-analytics.tsx | Found |
| client/src/pages/app-tour.tsx | Found |
| client/src/pages/astrology.tsx | Found |
| client/src/pages/blueprint.tsx | Found |
| client/src/pages/browse.tsx | Not found; may be indirect, aliased, or legacy |
| client/src/pages/calendar-month.tsx | Found |
| client/src/pages/calendar-plans.tsx | Found |
| client/src/pages/calendar-schedule.tsx | Found |
| client/src/pages/challenges.tsx | Found |
| client/src/pages/checkout.tsx | Found |
| client/src/pages/community.tsx | Found |
| client/src/pages/cook-session.tsx | Found |
| client/src/pages/cosmic.tsx | Found |
| client/src/pages/daily-schedule.tsx | Found |
| client/src/pages/day-start.tsx | Found |
| client/src/pages/dev-routes.tsx | Found |
| client/src/pages/dimension-overview.tsx | Found |
| client/src/pages/dw-learns.tsx | Found |
| client/src/pages/elevation-plan.tsx | Found |
| client/src/pages/energy-transmutation.tsx | Found |
| client/src/pages/enhanced-onboarding.tsx | Found |
| client/src/pages/expand-my-week.tsx | Found |
| client/src/pages/export.tsx | Found |
| client/src/pages/feed.tsx | Found |
| client/src/pages/feedback.tsx | Found |
| client/src/pages/finances.tsx | Found |
| client/src/pages/goals.tsx | Found |
| client/src/pages/group-challenges.tsx | Found |
| client/src/pages/guidance-conversations.tsx | Found |
| client/src/pages/guidance.tsx | Found |
| client/src/pages/habits.tsx | Found |
| client/src/pages/health-data.tsx | Found |
| client/src/pages/import.tsx | Found |
| client/src/pages/imports-new.tsx | Found |
| client/src/pages/imports.tsx | Found |
| client/src/pages/insights.tsx | Found |
| client/src/pages/journal.tsx | Found |
| client/src/pages/library.tsx | Found |
| client/src/pages/life-blueprint-v2.tsx | Found |
| client/src/pages/life-dashboard.tsx | Not found; may be indirect, aliased, or legacy |
| client/src/pages/life-dimensions.tsx | Not found; may be indirect, aliased, or legacy |
| client/src/pages/life-switchboard.tsx | Not found; may be indirect, aliased, or legacy |
| client/src/pages/life-system-document.tsx | Found |
| client/src/pages/life-system-import.tsx | Found |
| client/src/pages/life-system-onboarding.tsx | Found |
| client/src/pages/life-system-pillar-detail.tsx | Found |
| client/src/pages/life-system-project-detail.tsx | Found |
| client/src/pages/life-system.tsx | Found |
| client/src/pages/meal-prep.tsx | Found |
| client/src/pages/mood-tracker.tsx | Found |
| client/src/pages/my-level.tsx | Found |
| client/src/pages/my-life.tsx | Found |
| client/src/pages/my-plan.tsx | Found |
| client/src/pages/my-progress.tsx | Found |
| client/src/pages/not-found-404.tsx | Found |
| client/src/pages/paywall.tsx | Found |
| client/src/pages/plan-builder.tsx | Found |
| client/src/pages/plan-detail.tsx | Found |
| client/src/pages/plan-history.tsx | Found |
| client/src/pages/plan-page.tsx | Found |
| client/src/pages/plans.tsx | Found |
| client/src/pages/privacy-terms.tsx | Found |
| client/src/pages/projects.tsx | Found |
| client/src/pages/recovery.tsx | Found |
| client/src/pages/relationships.tsx | Found |
| client/src/pages/reset-password.tsx | Found |
| client/src/pages/role-map.tsx | Found |
| client/src/pages/routine-detail.tsx | Found |
| client/src/pages/routine-template-detail.tsx | Found |
| client/src/pages/routines.tsx | Found |
| client/src/pages/schedule-review.tsx | Found |
| client/src/pages/settings.tsx | Found |
| client/src/pages/shared-attention.tsx | Found |
| client/src/pages/shopping-list.tsx | Found |
| client/src/pages/spiritual.tsx | Found |
| client/src/pages/subscription.tsx | Found |
| client/src/pages/support-report.tsx | Found |
| client/src/pages/switch-training.tsx | Found |
| client/src/pages/switchboard-intake.tsx | Found |
| client/src/pages/systems/training.tsx | Found |
| client/src/pages/systems/wake-up.tsx | Found |
| client/src/pages/systems/wind-down.tsx | Found |
| client/src/pages/systems-hub.tsx | Not found; may be indirect, aliased, or legacy |
| client/src/pages/talk-it-out.tsx | Found |
| client/src/pages/tasks.tsx | Found |
| client/src/pages/tools.tsx | Found |
| client/src/pages/tours-hub.tsx | Found |
| client/src/pages/tracking.tsx | Found |
| client/src/pages/values-rules-profile.tsx | Found |
| client/src/pages/voice-mode.tsx | Found |
| client/src/pages/voice-onboarding.tsx | Found |
| client/src/pages/wearable-manager.tsx | Found |
| client/src/pages/week-schedule.tsx | Found |
| client/src/pages/weekly-checkin.tsx | Found |
| client/src/pages/weekly-review.tsx | Found |
| client/src/pages/welcome-back.tsx | Found |
| client/src/pages/welcome.tsx | Found |
| client/src/pages/wellness-preferences.tsx | Found |
| client/src/pages/workout-analytics.tsx | Found |
| client/src/pages/workout.tsx | Found |
| client/src/pages/zones/index.tsx | Found |
| client/src/pages/zones/zone-detail.tsx | Found |

## API declarations
| Method | Path or expression | Source | Registration signal |
| --- | --- | --- | --- |
| GET | /api/csrf-token | server/routes.ts:601 | Main/direct-import candidate |
| PATCH | /api/* | server/routes.ts:665 | Main/direct-import candidate |
| GET | /api/auth/google/callback | server/routes.ts:835 | Main/direct-import candidate |
| GET | /api/auth/google | server/routes.ts:856 | Main/direct-import candidate |
| GET | /api/auth/google/callback | server/routes.ts:872 | Main/direct-import candidate |
| GET | /api/auth/google | server/routes.ts:924 | Main/direct-import candidate |
| GET | /api/auth/facebook | server/routes.ts:946 | Main/direct-import candidate |
| GET | /api/auth/facebook/callback | server/routes.ts:961 | Main/direct-import candidate |
| GET | /api/auth/facebook | server/routes.ts:1002 | Main/direct-import candidate |
| GET | /api/auth/facebook/callback | server/routes.ts:1005 | Main/direct-import candidate |
| GET | /api/auth/providers | server/routes.ts:1011 | Main/direct-import candidate |
| POST | /api/auth/register | server/routes.ts:1018 | Main/direct-import candidate |
| POST | /api/auth/login | server/routes.ts:1173 | Main/direct-import candidate |
| POST | /api/auth/logout | server/routes.ts:1228 | Main/direct-import candidate |
| DELETE | /api/auth/delete-account | server/routes.ts:1234 | Main/direct-import candidate |
| DELETE | /api/user/life-system/reset | server/routes.ts:1268 | Main/direct-import candidate |
| GET | /api/auth/me | server/routes.ts:1311 | Main/direct-import candidate |
| PATCH | /api/auth/me | server/routes.ts:1344 | Main/direct-import candidate |
| POST | /api/lifecycle/return-event | server/routes.ts:1395 | Main/direct-import candidate |
| POST | /api/today-checkin | server/routes.ts:1418 | Main/direct-import candidate |
| GET | /api/today-checkin/:dateKey | server/routes.ts:1463 | Main/direct-import candidate |
| POST | /api/tour-progress/:tourId/complete | server/routes.ts:1480 | Main/direct-import candidate |
| GET | /api/tour-progress | server/routes.ts:1507 | Main/direct-import candidate |
| POST | /api/feedback | server/routes.ts:1518 | Main/direct-import candidate |
| POST | /api/support/report | server/routes.ts:1572 | Main/direct-import candidate |
| GET | /api/conversations | server/routes.ts:1618 | Main/direct-import candidate |
| POST | /api/conversations | server/routes.ts:1628 | Main/direct-import candidate |
| POST | /api/conversations/sync | server/routes.ts:1644 | Main/direct-import candidate |
| GET | /api/conversations/:id | server/routes.ts:1690 | Main/direct-import candidate |
| PATCH | /api/conversations/:id | server/routes.ts:1703 | Main/direct-import candidate |
| DELETE | /api/conversations/:id | server/routes.ts:1724 | Main/direct-import candidate |
| GET | /api/sync/sessions | server/routes.ts:1738 | Main/direct-import candidate |
| GET | /api/sync/sessions/active | server/routes.ts:1748 | Main/direct-import candidate |
| POST | /api/sync/sessions | server/routes.ts:1776 | Main/direct-import candidate |
| GET | /api/sync/sessions/:id | server/routes.ts:1798 | Main/direct-import candidate |
| PATCH | /api/sync/sessions/:id | server/routes.ts:1812 | Main/direct-import candidate |
| POST | /api/sync/items | server/routes.ts:1826 | Main/direct-import candidate |
| PATCH | /api/sync/items/:id | server/routes.ts:1856 | Main/direct-import candidate |
| POST | /api/sync/items/group/:sessionId/:groupKey/accept | server/routes.ts:1873 | Main/direct-import candidate |
| POST | /api/sync/items/group/:sessionId/:groupKey/reject | server/routes.ts:1908 | Main/direct-import candidate |
| POST | /api/interactions | server/routes.ts:1922 | Main/direct-import candidate |
| GET | /api/patterns | server/routes.ts:1943 | Main/direct-import candidate |
| GET | /api/ai/status | server/routes.ts:1955 | Main/direct-import candidate |
| GET | /api/ai/insights | server/routes.ts:1964 | Main/direct-import candidate |
| GET | /api/weekly-checkin/state | server/routes.ts:1976 | Main/direct-import candidate |
| POST | /api/weekly-checkin/start | server/routes.ts:2010 | Main/direct-import candidate |
| GET | /api/weekly-checkin/:weekNumber | server/routes.ts:2030 | Main/direct-import candidate |
| POST | /api/weekly-checkin/:weekNumber/save | server/routes.ts:2045 | Main/direct-import candidate |
| POST | /api/auth/forgot-password | server/routes.ts:2077 | Main/direct-import candidate |
| POST | /api/auth/reset-password | server/routes.ts:2120 | Main/direct-import candidate |
| GET | /api/auth/verify-reset-token | server/routes.ts:2169 | Main/direct-import candidate |
| POST | /api/search | server/routes.ts:2189 | Main/direct-import candidate |
| POST | /api/ingredient-substitutes | server/routes.ts:2214 | Main/direct-import candidate |
| POST | /api/alternatives | server/routes.ts:2233 | Main/direct-import candidate |
| POST | /api/ai/cook-session | server/routes.ts:2260 | Main/direct-import candidate |
| POST | /api/chat | server/routes.ts:2321 | Main/direct-import candidate |
| POST | /api/chat/smart | server/routes.ts:2322 | Main/direct-import candidate |
| POST | /api/chat/command | server/routes.ts:2335 | Main/direct-import candidate |
| POST | /api/chat/stream | server/routes.ts:2385 | Main/direct-import candidate |
| POST | /api/workout/generate | server/routes.ts:2671 | Main/direct-import candidate |
| POST | /api/meditation/suggest | server/routes.ts:2684 | Main/direct-import candidate |
| POST | /api/learn-mode/question | server/routes.ts:2697 | Main/direct-import candidate |
| GET | /api/category-entries | server/routes.ts:2708 | Main/direct-import candidate |
| DELETE | /api/category-entries/:id | server/routes.ts:2722 | Main/direct-import candidate |
| GET | /api/dashboard | server/routes.ts:2736 | Main/direct-import candidate |
| GET | /api/proactive/nudges | server/routes.ts:2757 | Main/direct-import candidate |
| GET | /api/proactive/briefing | server/routes.ts:2768 | Main/direct-import candidate |
| POST | /api/ai/chips | server/routes.ts:2780 | Main/direct-import candidate |
| GET | /api/browse/music | server/routes.ts:2812 | Main/direct-import candidate |
| POST | /api/ai/explain | server/routes.ts:2884 | Main/direct-import candidate |
| POST | /api/ai/fix-transcript | server/routes.ts:2917 | Main/direct-import candidate |
| GET | /api/ai/proactive-opener | server/routes.ts:2953 | Main/direct-import candidate |
| GET | /api/summary | server/routes.ts:2983 | Main/direct-import candidate |
| POST | /api/search/unified | server/routes.ts:3048 | Main/direct-import candidate |
| GET | /api/goals | server/routes.ts:3158 | Main/direct-import candidate |
| GET | /api/goals/progress-data | server/routes.ts:3164 | Main/direct-import candidate |
| POST | /api/goals | server/routes.ts:3284 | Main/direct-import candidate |
| PATCH | /api/goals/:id | server/routes.ts:3315 | Main/direct-import candidate |
| DELETE | /api/goals/:id | server/routes.ts:3335 | Main/direct-import candidate |
| GET | /api/habits | server/routes.ts:3348 | Main/direct-import candidate |
| POST | /api/habits | server/routes.ts:3360 | Main/direct-import candidate |
| PATCH | /api/habits/:id | server/routes.ts:3391 | Main/direct-import candidate |
| DELETE | /api/habits/:id | server/routes.ts:3426 | Main/direct-import candidate |
| POST | /api/habits/:id/log | server/routes.ts:3439 | Main/direct-import candidate |
| POST | /api/habits/:id/toggle | server/routes.ts:3461 | Main/direct-import candidate |
| GET | /api/mood | server/routes.ts:3494 | Main/direct-import candidate |
| GET | /api/mood/today | server/routes.ts:3499 | Main/direct-import candidate |
| POST | /api/mood | server/routes.ts:3504 | Main/direct-import candidate |
| GET | /api/mood/timeline | server/routes.ts:3533 | Main/direct-import candidate |
| GET | /api/mood/insights | server/routes.ts:3614 | Main/direct-import candidate |
| POST | /api/mood/insights/refresh | server/routes.ts:3626 | Main/direct-import candidate |
| GET | /api/mood/patterns | server/routes.ts:3640 | Main/direct-import candidate |
| POST | /api/mood/journal | server/routes.ts:3676 | Main/direct-import candidate |
| GET | /api/mood/:id/journal | server/routes.ts:3716 | Main/direct-import candidate |
| GET | /api/schedule | server/routes.ts:3731 | Main/direct-import candidate |
| POST | /api/schedule | server/routes.ts:3736 | Main/direct-import candidate |
| PATCH | /api/schedule/:id | server/routes.ts:3748 | Main/direct-import candidate |
| DELETE | /api/schedule/:id | server/routes.ts:3768 | Main/direct-import candidate |
| GET | /api/checkins | server/routes.ts:3781 | Main/direct-import candidate |
| GET | /api/progress | server/routes.ts:3787 | Main/direct-import candidate |
| GET | /api/insight | server/routes.ts:3800 | Main/direct-import candidate |
| POST | /api/insights/analyze | server/routes.ts:3836 | Main/direct-import candidate |
| GET | /api/blueprint | server/routes.ts:3871 | Main/direct-import candidate |
| PATCH | /api/blueprint | server/routes.ts:3902 | Main/direct-import candidate |
| POST | /api/blueprint/baseline | server/routes.ts:3923 | Main/direct-import candidate |
| POST | /api/blueprint/signals | server/routes.ts:3955 | Main/direct-import candidate |
| GET | /api/blueprint/actions | server/routes.ts:3987 | Main/direct-import candidate |
| POST | /api/blueprint/actions | server/routes.ts:4001 | Main/direct-import candidate |
| PATCH | /api/blueprint/actions/:id | server/routes.ts:4020 | Main/direct-import candidate |
| DELETE | /api/blueprint/actions/:id | server/routes.ts:4042 | Main/direct-import candidate |
| POST | /api/blueprint/support | server/routes.ts:4051 | Main/direct-import candidate |
| GET | /api/blueprint/reflections | server/routes.ts:4076 | Main/direct-import candidate |
| POST | /api/blueprint/reflections | server/routes.ts:4090 | Main/direct-import candidate |
| PATCH | /api/blueprint/reflections/:id | server/routes.ts:4109 | Main/direct-import candidate |
| DELETE | /api/blueprint/reflections/:id | server/routes.ts:4131 | Main/direct-import candidate |
| GET | /api/routines | server/routes.ts:4140 | Main/direct-import candidate |
| POST | /api/routines | server/routes.ts:4149 | Main/direct-import candidate |
| PATCH | /api/routines/:id | server/routes.ts:4162 | Main/direct-import candidate |
| DELETE | /api/routines/:id | server/routes.ts:4180 | Main/direct-import candidate |
| POST | /api/routines/generate-steps | server/routes.ts:4202 | Main/direct-import candidate |
| GET | /api/browse/ai-articles | server/routes.ts:4296 | Main/direct-import candidate |
| GET | /api/browse/for-you | server/routes.ts:4444 | Main/direct-import candidate |
| GET | /api/tasks | server/routes.ts:4624 | Main/direct-import candidate |
| POST | /api/tasks | server/routes.ts:4633 | Main/direct-import candidate |
| PATCH | /api/tasks/:id | server/routes.ts:4646 | Main/direct-import candidate |
| DELETE | /api/tasks/:id | server/routes.ts:4713 | Main/direct-import candidate |
| GET | /api/projects | server/routes.ts:4732 | Main/direct-import candidate |
| GET | /api/projects/:id | server/routes.ts:4741 | Main/direct-import candidate |
| POST | /api/projects | server/routes.ts:4753 | Main/direct-import candidate |
| PATCH | /api/projects/:id | server/routes.ts:4766 | Main/direct-import candidate |
| DELETE | /api/projects/:id | server/routes.ts:4782 | Main/direct-import candidate |
| GET | /api/projects/:id/chats | server/routes.ts:4794 | Main/direct-import candidate |
| POST | /api/projects/:id/chats | server/routes.ts:4803 | Main/direct-import candidate |
| GET | /api/calendar | server/routes.ts:4819 | Main/direct-import candidate |
| GET | /api/calendar/ical-token | server/routes.ts:4840 | Main/direct-import candidate |
| GET | /api/ical/:token | server/routes.ts:4847 | Main/direct-import candidate |
| GET | /api/calendar/:id | server/routes.ts:4891 | Main/direct-import candidate |
| POST | /api/calendar | server/routes.ts:4903 | Main/direct-import candidate |
| PATCH | /api/calendar/:id | server/routes.ts:4919 | Main/direct-import candidate |
| DELETE | /api/calendar/:id | server/routes.ts:4946 | Main/direct-import candidate |
| GET | /api/calendar/:eventId/tasks | server/routes.ts:4965 | Main/direct-import candidate |
| POST | /api/calendar/:eventId/tasks | server/routes.ts:4974 | Main/direct-import candidate |
| PATCH | /api/calendar/tasks/:taskId | server/routes.ts:5005 | Main/direct-import candidate |
| DELETE | /api/calendar/tasks/:taskId | server/routes.ts:5019 | Main/direct-import candidate |
| POST | /api/calendar/:eventId/suggest-tasks | server/routes.ts:5029 | Main/direct-import candidate |
| GET | /api/profile/lifestyle-preferences | server/routes.ts:5162 | Main/direct-import candidate |
| POST | /api/profile/lifestyle-preferences | server/routes.ts:5171 | Main/direct-import candidate |
| GET | /api/profile | server/routes.ts:5188 | Main/direct-import candidate |
| POST | /api/profile | server/routes.ts:5197 | Main/direct-import candidate |
| PATCH | /api/profile | server/routes.ts:5215 | Main/direct-import candidate |
| GET | /api/challenges | server/routes.ts:5240 | Main/direct-import candidate |
| GET | /api/challenges/:id | server/routes.ts:5249 | Main/direct-import candidate |
| POST | /api/challenges | server/routes.ts:5261 | Main/direct-import candidate |
| PATCH | /api/challenges/:id | server/routes.ts:5274 | Main/direct-import candidate |
| DELETE | /api/challenges/:id | server/routes.ts:5290 | Main/direct-import candidate |
| POST | /api/body-scans | server/routes.ts:5305 | Main/direct-import candidate |
| GET | /api/body-scan/availability | server/routes.ts:5313 | Main/direct-import candidate |
| POST | /api/body-scan/analyze | server/routes.ts:5317 | Main/direct-import candidate |
| GET | /api/my-plan | server/routes.ts:5373 | Main/direct-import candidate |
| GET | /api/wellness-content | server/routes.ts:5432 | Main/direct-import candidate |
| GET | /api/wellness-content/:id | server/routes.ts:5441 | Main/direct-import candidate |
| GET | /api/saved-content | server/routes.ts:5454 | Main/direct-import candidate |
| POST | /api/saved-content | server/routes.ts:5463 | Main/direct-import candidate |
| PATCH | /api/saved-content/:id | server/routes.ts:5479 | Main/direct-import candidate |
| DELETE | /api/saved-content/:id | server/routes.ts:5499 | Main/direct-import candidate |
| GET | /api/library | server/routes.ts:5532 | Main/direct-import candidate |
| POST | /api/library | server/routes.ts:5547 | Main/direct-import candidate |
| DELETE | /api/library/:id | server/routes.ts:5579 | Main/direct-import candidate |
| POST | /api/feed-interactions | server/routes.ts:5590 | Main/direct-import candidate |
| GET | /api/feed-interactions/not-interested | server/routes.ts:5606 | Main/direct-import candidate |
| POST | /api/feed/add-to-schedule | server/routes.ts:5619 | Main/direct-import candidate |
| POST | /api/explore/youtube | server/routes.ts:5720 | Main/direct-import candidate |
| POST | /api/explore/articles | server/routes.ts:5777 | Main/direct-import candidate |
| POST | /api/explore/exercises | server/routes.ts:5833 | Main/direct-import candidate |
| GET | /api/explore/suggestions | server/routes.ts:5896 | Main/direct-import candidate |
| GET | /api/system-modules | server/routes.ts:6000 | Main/direct-import candidate |
| GET | /api/system-modules/:id | server/routes.ts:6009 | Main/direct-import candidate |
| POST | /api/system-modules | server/routes.ts:6022 | Main/direct-import candidate |
| PATCH | /api/system-modules/:id | server/routes.ts:6035 | Main/direct-import candidate |
| DELETE | /api/system-modules/:id | server/routes.ts:6056 | Main/direct-import candidate |
| GET | /api/schedule-events | server/routes.ts:6070 | Main/direct-import candidate |
| POST | /api/schedule-events | server/routes.ts:6085 | Main/direct-import candidate |
| PATCH | /api/schedule-events/:id | server/routes.ts:6098 | Main/direct-import candidate |
| DELETE | /api/schedule-events/:id | server/routes.ts:6119 | Main/direct-import candidate |
| GET | /api/system-preferences | server/routes.ts:6133 | Main/direct-import candidate |
| POST | /api/system-preferences | server/routes.ts:6142 | Main/direct-import candidate |
| PATCH | /api/system-preferences | server/routes.ts:6160 | Main/direct-import candidate |
| POST | /api/documents/upload | server/routes.ts:6191 | Main/direct-import candidate |
| POST | /api/documents/:id/analyze | server/routes.ts:6261 | Main/direct-import candidate |
| GET | /api/documents/:id | server/routes.ts:6355 | Main/direct-import candidate |
| PATCH | /api/documents/:id/items | server/routes.ts:6373 | Main/direct-import candidate |
| POST | /api/documents/:id/commit | server/routes.ts:6410 | Main/direct-import candidate |
| GET | /api/documents | server/routes.ts:6551 | Main/direct-import candidate |
| POST | /api/import/upload | server/routes.ts:6561 | Main/direct-import candidate |
| POST | /api/import/analyze/:documentId | server/routes.ts:6629 | Main/direct-import candidate |
| POST | /api/import/commit/:documentId | server/routes.ts:6659 | Main/direct-import candidate |
| POST | /api/import/workout/:documentId | server/routes.ts:6735 | Main/direct-import candidate |
| POST | /api/import/calendar/:documentId | server/routes.ts:6791 | Main/direct-import candidate |
| GET | /api/meal-plans | server/routes.ts:6846 | Main/direct-import candidate |
| PATCH | /api/meal-plans/:id | server/routes.ts:6856 | Main/direct-import candidate |
| GET | /api/meal-plans/:id/meals | server/routes.ts:6887 | Main/direct-import candidate |
| PATCH | /api/meals/:id | server/routes.ts:6901 | Main/direct-import candidate |
| GET | /api/import/drafts | server/routes.ts:6922 | Main/direct-import candidate |
| GET | /api/workout-plans | server/routes.ts:6934 | Main/direct-import candidate |
| GET | /api/workout-plans/:id | server/routes.ts:6943 | Main/direct-import candidate |
| POST | /api/workout-plans | server/routes.ts:6955 | Main/direct-import candidate |
| PATCH | /api/workout-plans/:id | server/routes.ts:6983 | Main/direct-import candidate |
| DELETE | /api/workout-plans/:id | server/routes.ts:7007 | Main/direct-import candidate |
| GET | /api/workout-plans/:id/exercises | server/routes.ts:7020 | Main/direct-import candidate |
| GET | /api/exercises | server/routes.ts:7033 | Main/direct-import candidate |
| PATCH | /api/exercises/:id | server/routes.ts:7042 | Main/direct-import candidate |
| GET | /api/workout-sessions | server/routes.ts:7064 | Main/direct-import candidate |
| GET | /api/workout-sessions/:id | server/routes.ts:7073 | Main/direct-import candidate |
| POST | /api/workout-sessions | server/routes.ts:7086 | Main/direct-import candidate |
| PATCH | /api/workout-sessions/:id | server/routes.ts:7111 | Main/direct-import candidate |
| DELETE | /api/workout-sessions/:id | server/routes.ts:7147 | Main/direct-import candidate |
| PUT | /api/workout-sessions/:id/steps/:stepIndex | server/routes.ts:7161 | Main/direct-import candidate |
| GET | /api/meal-prep-preferences | server/routes.ts:7197 | Main/direct-import candidate |
| POST | /api/meal-prep-preferences | server/routes.ts:7208 | Main/direct-import candidate |
| GET | /api/shopping-lists | server/routes.ts:7228 | Main/direct-import candidate |
| GET | /api/shopping-lists/:id | server/routes.ts:7239 | Main/direct-import candidate |
| POST | /api/shopping-lists | server/routes.ts:7254 | Main/direct-import candidate |
| PATCH | /api/shopping-lists/:id | server/routes.ts:7282 | Main/direct-import candidate |
| DELETE | /api/shopping-lists/:id | server/routes.ts:7301 | Main/direct-import candidate |
| POST | /api/shopping-lists/:id/items | server/routes.ts:7316 | Main/direct-import candidate |
| PATCH | /api/shopping-lists/:listId/items/:itemId | server/routes.ts:7358 | Main/direct-import candidate |
| DELETE | /api/shopping-lists/:listId/items/:itemId | server/routes.ts:7377 | Main/direct-import candidate |
| POST | /api/shopping-lists/generate-from-plan/:planId | server/routes.ts:7392 | Main/direct-import candidate |
| POST | /api/life-system/extract | server/routes.ts:7459 | Main/direct-import candidate |
| POST | /api/life-system/save-items | server/routes.ts:7548 | Main/direct-import candidate |
| GET | /api/astrology/chart | server/routes.ts:7986 | Main/direct-import candidate |
| POST | /api/astrology/chart | server/routes.ts:8000 | Main/direct-import candidate |
| POST | /api/astrology/calculate | server/routes.ts:8092 | Main/direct-import candidate |
| POST | /api/local-resources/search | server/routes.ts:8127 | Main/direct-import candidate |
| GET | /api/admin/scheduler-slots | server/routes.ts:8282 | Main/direct-import candidate |
| GET | /api/admin/monitoring-alerts | server/routes.ts:8323 | Main/direct-import candidate |
| POST | /api/admin/monitoring-alerts/:alertType/snooze | server/routes.ts:8360 | Main/direct-import candidate |
| GET | /api/dimension-blueprints | server/routes.ts:8405 | Main/direct-import candidate |
| POST | /api/dimension-blueprints | server/routes.ts:8417 | Main/direct-import candidate |
| PATCH | /api/dimension-blueprints/:id | server/routes.ts:8434 | Main/direct-import candidate |
| GET | /api/reset-protocol | server/routes.ts:8458 | Main/direct-import candidate |
| POST | /api/reset-protocol | server/routes.ts:8469 | Main/direct-import candidate |
| PATCH | /api/reset-protocol/:id | server/routes.ts:8486 | Main/direct-import candidate |
| GET | /api/patterns | server/routes.ts:8510 | Main/direct-import candidate |
| POST | /api/patterns | server/routes.ts:8522 | Main/direct-import candidate |
| GET | /api/tracking-logs | server/routes.ts:8540 | Main/direct-import candidate |
| POST | /api/tracking-logs | server/routes.ts:8553 | Main/direct-import candidate |
| GET | /api/meal-logs | server/routes.ts:8571 | Main/direct-import candidate |
| POST | /api/meal-logs | server/routes.ts:8583 | Main/direct-import candidate |
| GET | /api/water-logs | server/routes.ts:8601 | Main/direct-import candidate |
| POST | /api/water-logs | server/routes.ts:8613 | Main/direct-import candidate |
| GET | /api/universal-plans | server/routes.ts:8631 | Main/direct-import candidate |
| POST | /api/universal-plans | server/routes.ts:8643 | Main/direct-import candidate |
| PATCH | /api/universal-plans/:id | server/routes.ts:8660 | Main/direct-import candidate |
| GET | /api/completion-status | server/routes.ts:8684 | Main/direct-import candidate |
| POST | /api/completion-status | server/routes.ts:8708 | Main/direct-import candidate |
| GET | /api/achievements | server/routes.ts:8736 | Main/direct-import candidate |
| POST | /api/achievements | server/routes.ts:8746 | Main/direct-import candidate |
| GET | /api/streaks | server/routes.ts:8760 | Main/direct-import candidate |
| POST | /api/streaks | server/routes.ts:8774 | Main/direct-import candidate |
| PATCH | /api/streaks/:id | server/routes.ts:8787 | Main/direct-import candidate |
| GET | /api/life-dimension-assessments | server/routes.ts:8821 | Main/direct-import candidate |
| POST | /api/life-dimension-assessments | server/routes.ts:8832 | Main/direct-import candidate |
| GET | /api/dimension-systems | server/routes.ts:8850 | Main/direct-import candidate |
| POST | /api/dimension-systems | server/routes.ts:8862 | Main/direct-import candidate |
| PATCH | /api/dimension-systems/:id | server/routes.ts:8879 | Main/direct-import candidate |
| DELETE | /api/dimension-systems/:id | server/routes.ts:8901 | Main/direct-import candidate |
| GET | /api/wellness-preferences | server/routes.ts:8914 | Main/direct-import candidate |
| POST | /api/wellness-preferences | server/routes.ts:8925 | Main/direct-import candidate |
| PATCH | /api/wellness-preferences/:id | server/routes.ts:8942 | Main/direct-import candidate |
| GET | /api/cosmic/consent | server/routes.ts:8966 | Main/direct-import candidate |
| PATCH | /api/cosmic/consent | server/routes.ts:8980 | Main/direct-import candidate |
| GET | /api/user-values-rules | server/routes.ts:9025 | Main/direct-import candidate |
| POST | /api/user-values-rules | server/routes.ts:9036 | Main/direct-import candidate |
| PATCH | /api/user-values-rules/:id | server/routes.ts:9053 | Main/direct-import candidate |
| GET | /api/feature-settings | server/routes.ts:9076 | Main/direct-import candidate |
| POST | /api/feature-settings | server/routes.ts:9087 | Main/direct-import candidate |
| PATCH | /api/feature-settings/:id | server/routes.ts:9104 | Main/direct-import candidate |
| GET | /api/household-cleaning-tasks | server/routes.ts:9127 | Main/direct-import candidate |
| POST | /api/household-cleaning-tasks | server/routes.ts:9138 | Main/direct-import candidate |
| PATCH | /api/household-cleaning-tasks/:id | server/routes.ts:9155 | Main/direct-import candidate |
| DELETE | /api/household-cleaning-tasks/:id | server/routes.ts:9177 | Main/direct-import candidate |
| GET | /api/household-laundry-schedule | server/routes.ts:9190 | Main/direct-import candidate |
| POST | /api/household-laundry-schedule | server/routes.ts:9201 | Main/direct-import candidate |
| PATCH | /api/household-laundry-schedule/:id | server/routes.ts:9218 | Main/direct-import candidate |
| DELETE | /api/household-laundry-schedule/:id | server/routes.ts:9240 | Main/direct-import candidate |
| GET | /api/ai-feature-usage | server/routes.ts:9253 | Main/direct-import candidate |
| POST | /api/ai-feature-usage/track | server/routes.ts:9269 | Main/direct-import candidate |
| GET | /api/ai-feature-usage/most-used | server/routes.ts:9284 | Main/direct-import candidate |
| GET | /api/ai-suggestions | server/routes.ts:9303 | Main/direct-import candidate |
| POST | /api/ai-suggestions | server/routes.ts:9315 | Main/direct-import candidate |
| PATCH | /api/ai-suggestions/:id | server/routes.ts:9332 | Main/direct-import candidate |
| GET | /api/insights | server/routes.ts:9370 | Main/direct-import candidate |
| POST | /api/insights | server/routes.ts:9383 | Main/direct-import candidate |
| POST | /api/insights/bulk | server/routes.ts:9399 | Main/direct-import candidate |
| PATCH | /api/insights/:id | server/routes.ts:9421 | Main/direct-import candidate |
| DELETE | /api/insights/:id | server/routes.ts:9447 | Main/direct-import candidate |
| POST | /api/dw/processConversation | server/routes.ts:9481 | Main/direct-import candidate |
| POST | /api/dw/processConversation/preview | server/routes.ts:9545 | Main/direct-import candidate |
| GET | /api/dw/latestInsight | server/routes.ts:9566 | Main/direct-import candidate |
| GET | /api/dw/insights | server/routes.ts:9578 | Main/direct-import candidate |
| GET | /api/dw/latestJournal | server/routes.ts:9591 | Main/direct-import candidate |
| GET | /api/dw/journalEntries | server/routes.ts:9603 | Main/direct-import candidate |
| GET | /api/dw/followups | server/routes.ts:9616 | Main/direct-import candidate |
| PATCH | /api/dw/followups/:id | server/routes.ts:9630 | Main/direct-import candidate |
| GET | /api/elevation/check | server/routes.ts:9776 | Main/direct-import candidate |
| POST | /api/elevation/check | server/routes.ts:9797 | Main/direct-import candidate |
| POST | /api/support/detailed-report | server/routes.ts:9896 | Main/direct-import candidate |
| POST | /api/elevation-plans/preview | server/routes.ts:10035 | Main/direct-import candidate |
| POST | /api/elevation-plans/draft | server/routes.ts:10052 | Main/direct-import candidate |
| GET | /api/elevation-plans/active | server/routes.ts:10165 | Main/direct-import candidate |
| GET | /api/elevation-plans | server/routes.ts:10182 | Main/direct-import candidate |
| GET | /api/elevation-plans/:id | server/routes.ts:10195 | Main/direct-import candidate |
| PATCH | /api/elevation-plans/:id | server/routes.ts:10212 | Main/direct-import candidate |
| PATCH | /api/elevation-plan-actions/:id | server/routes.ts:10288 | Main/direct-import candidate |
| GET | /api/weekly-review/:planId | server/routes.ts:10323 | Main/direct-import candidate |
| POST | /api/weekly-review/:planId | server/routes.ts:10381 | Main/direct-import candidate |
| POST | /api/elevation-plan-actions/:id/add-to-calendar | server/routes.ts:10436 | Main/direct-import candidate |
| DELETE | /api/elevation-plan-actions/:id/remove-from-calendar | server/routes.ts:10488 | Main/direct-import candidate |
| POST | /api/elevation-plan-actions/:id/add-to-tasks | server/routes.ts:10510 | Main/direct-import candidate |
| DELETE | /api/elevation-plan-actions/:id/remove-from-tasks | server/routes.ts:10552 | Main/direct-import candidate |
| GET | /api/reminders | server/routes.ts:10576 | Main/direct-import candidate |
| POST | /api/reminders | server/routes.ts:10589 | Main/direct-import candidate |
| PATCH | /api/reminders/:id | server/routes.ts:10605 | Main/direct-import candidate |
| POST | /api/reminders/cancel-by-source | server/routes.ts:10635 | Main/direct-import candidate |
| GET | /api/learning-profile | server/routes.ts:10656 | Main/direct-import candidate |
| PATCH | /api/learning-profile | server/routes.ts:10682 | Main/direct-import candidate |
| POST | /api/learning-profile/reset | server/routes.ts:10698 | Main/direct-import candidate |
| POST | /api/learning-profile/auto-update | server/routes.ts:10711 | Main/direct-import candidate |
| POST | /api/analytics/events | server/routes.ts:10877 | Main/direct-import candidate |
| GET | /api/health/ai | server/routes.ts:10923 | Main/direct-import candidate |
| GET | /api/health/email | server/routes.ts:10934 | Main/direct-import candidate |
| GET | /api/ocr/status | server/routes.ts:10961 | Main/direct-import candidate |
| POST | /api/week-planner/chat | server/routes.ts:10988 | Main/direct-import candidate |
| POST | /api/week-planner/confirm | server/routes.ts:11121 | Main/direct-import candidate |
| GET | /api/browse/entertainment | server/routes.ts:11224 | Main/direct-import candidate |
| GET | /api/browse/activities | server/routes.ts:11299 | Main/direct-import candidate |
| GET | /api/browse/learning | server/routes.ts:11371 | Main/direct-import candidate |
| GET | /api/discover/feed | server/routes.ts:11477 | Main/direct-import candidate |
| GET | /api/notifications | server/routes.ts:11740 | Main/direct-import candidate |
| GET | /api/notifications/count | server/routes.ts:11750 | Main/direct-import candidate |
| PUT | /api/notifications/:id/read | server/routes.ts:11759 | Main/direct-import candidate |
| PUT | /api/notifications/read-all | server/routes.ts:11768 | Main/direct-import candidate |
| DELETE | /api/notifications/:id | server/routes.ts:11777 | Main/direct-import candidate |
| POST | /api/notifications/dw-daily | server/routes.ts:11787 | Main/direct-import candidate |
| GET | /api/users/check-username | server/routes.ts:11831 | Main/direct-import candidate |
| POST | /api/users/set-username | server/routes.ts:11843 | Main/direct-import candidate |
| PATCH | /api/users/me | server/routes.ts:11858 | Main/direct-import candidate |
| GET | /api/discover/filter | server/routes.ts:11880 | Main/direct-import candidate |
| POST | /api/life-system/import/parse | server/routes.ts:11917 | Main/direct-import candidate |
| POST | /api/life-system/import/apply | server/routes.ts:11936 | Main/direct-import candidate |
| POST | /api/life-system/import/check-conflicts | server/routes.ts:12478 | Main/direct-import candidate |
| POST | /api/tts | server/routes.ts:12514 | Main/direct-import candidate |
| POST | /api/transcribe | server/routes.ts:12549 | Main/direct-import candidate |
| POST | /api/assistant/log | server/routes.ts:12574 | Main/direct-import candidate |
| GET | /api/workout-sessions/analytics | server/routes.ts:12592 | Main/direct-import candidate |
| POST | /api/push/subscribe | server/routes.ts:12645 | Main/direct-import candidate |
| DELETE | /api/push/subscribe | server/routes.ts:12668 | Main/direct-import candidate |
| POST | /api/push/test | server/routes.ts:12685 | Main/direct-import candidate |
| GET | /api/push/vapid-key | server/routes.ts:12715 | Main/direct-import candidate |
| GET | /api/health-metrics | server/routes.ts:12732 | Main/direct-import candidate |
| POST | /api/health-metrics | server/routes.ts:12760 | Main/direct-import candidate |
| DELETE | /api/health-metrics/:id | server/routes.ts:12792 | Main/direct-import candidate |
| POST | /api/accountability/commit | server/routes/accountability-routes.ts:17 | Main/direct-import candidate |
| POST | /api/accountability/complete | server/routes/accountability-routes.ts:57 | Main/direct-import candidate |
| GET | /api/accountability/stats | server/routes/accountability-routes.ts:93 | Main/direct-import candidate |
| GET | /api/accountability/records | server/routes/accountability-routes.ts:103 | Main/direct-import candidate |
| GET | /api/accountability/today | server/routes/accountability-routes.ts:123 | Main/direct-import candidate |
| GET | /api/accountability/synopsis | server/routes/accountability-routes.ts:133 | Main/direct-import candidate |
| GET | /api/accountability/preferences | server/routes/accountability-routes.ts:143 | Main/direct-import candidate |
| PUT | /api/accountability/preferences | server/routes/accountability-routes.ts:153 | Main/direct-import candidate |
| POST | /api/accountability/partner/invite | server/routes/accountability-routes.ts:179 | Main/direct-import candidate |
| GET | /api/accountability/partner | server/routes/accountability-routes.ts:225 | Main/direct-import candidate |
| GET | /api/accountability/partner/invite/:token | server/routes/accountability-routes.ts:239 | Main/direct-import candidate |
| POST | /api/accountability/partner/accept/:token | server/routes/accountability-routes.ts:265 | Main/direct-import candidate |
| POST | /api/accountability/partner/decline/:token | server/routes/accountability-routes.ts:284 | Main/direct-import candidate |
| DELETE | /api/accountability/partner | server/routes/accountability-routes.ts:303 | Main/direct-import candidate |
| DELETE | /api/accountability/partner/invite/:inviteId | server/routes/accountability-routes.ts:318 | Main/direct-import candidate |
| POST | /api/accountability/reminders/skip | server/routes/accountability-routes.ts:334 | Main/direct-import candidate |
| POST | /api/accountability/reminders/skip-batch | server/routes/accountability-routes.ts:357 | Main/direct-import candidate |
| POST | /api/accountability/reminders/restore | server/routes/accountability-routes.ts:395 | Main/direct-import candidate |
| POST | /api/accountability/reminders/restore-batch | server/routes/accountability-routes.ts:421 | Main/direct-import candidate |
| GET | /api/accountability/check-in-status | server/routes/accountability-routes.ts:458 | Main/direct-import candidate |
| POST | /api/accountability/evening-check-in | server/routes/accountability-routes.ts:602 | Main/direct-import candidate |
| GET | /api/admin/dw-role-picks/summary | server/routes/admin-progress.ts:12 | Main/direct-import candidate |
| GET | /api/auth/role | server/routes/admin-progress.ts:23 | Main/direct-import candidate |
| GET | /api/admin/metrics/summary | server/routes/admin-progress.ts:48 | Main/direct-import candidate |
| GET | /api/admin/metrics/funnel | server/routes/admin-progress.ts:87 | Main/direct-import candidate |
| GET | /api/admin/metrics/switches | server/routes/admin-progress.ts:111 | Main/direct-import candidate |
| GET | /api/admin/metrics/recommendations | server/routes/admin-progress.ts:151 | Main/direct-import candidate |
| GET | /api/admin/metrics/timeband | server/routes/admin-progress.ts:178 | Main/direct-import candidate |
| GET | /api/admin/metrics/flags | server/routes/admin-progress.ts:208 | Main/direct-import candidate |
| GET | /api/admin/metrics/errors | server/routes/admin-progress.ts:226 | Main/direct-import candidate |
| GET | /api/admin/analytics | server/routes/admin-progress.ts:245 | Main/direct-import candidate |
| GET | /api/progress/summary | server/routes/admin-progress.ts:258 | Main/direct-import candidate |
| GET | /api/progress/switches | server/routes/admin-progress.ts:290 | Main/direct-import candidate |
| GET | /api/progress/patterns | server/routes/admin-progress.ts:313 | Main/direct-import candidate |
| GET | /api/recommendation/today | server/routes/admin-progress.ts:345 | Main/direct-import candidate |
| GET | /api/user/progress | server/routes/admin-progress.ts:368 | Main/direct-import candidate |
| GET | /api/astrology/predictions | server/routes/admin-progress.ts:384 | Main/direct-import candidate |
| POST | /api/astrology/predictions | server/routes/admin-progress.ts:398 | Main/direct-import candidate |
| GET | /api/ai-feature-usage | server/routes/ai-features.ts:10 | No direct main import found |
| POST | /api/ai-feature-usage/track | server/routes/ai-features.ts:26 | No direct main import found |
| GET | /api/ai-feature-usage/most-used | server/routes/ai-features.ts:41 | No direct main import found |
| GET | /api/ai-suggestions | server/routes/ai-features.ts:60 | No direct main import found |
| POST | /api/ai-suggestions | server/routes/ai-features.ts:72 | No direct main import found |
| PATCH | /api/ai-suggestions/:id | server/routes/ai-features.ts:89 | No direct main import found |
| GET | /api/insights | server/routes/ai-features.ts:123 | No direct main import found |
| POST | /api/insights | server/routes/ai-features.ts:136 | No direct main import found |
| POST | /api/insights/bulk | server/routes/ai-features.ts:152 | No direct main import found |
| PATCH | /api/insights/:id | server/routes/ai-features.ts:174 | No direct main import found |
| DELETE | /api/insights/:id | server/routes/ai-features.ts:193 | No direct main import found |
| POST | /api/analytics/events | server/routes/analytics-health.ts:24 | No direct main import found |
| GET | /api/health/ai | server/routes/analytics-health.ts:68 | No direct main import found |
| GET | /api/health/email | server/routes/analytics-health.ts:79 | No direct main import found |
| GET | /api/ocr/status | server/routes/analytics-health.ts:106 | No direct main import found |
| GET | /api/astrology/chart | server/routes/astrology.ts:12 | No direct main import found |
| POST | /api/astrology/chart | server/routes/astrology.ts:26 | No direct main import found |
| POST | /api/astrology/calculate | server/routes/astrology.ts:118 | No direct main import found |
| POST | /api/auth/register | server/routes/auth-extra.ts:19 | No direct main import found |
| POST | /api/auth/login | server/routes/auth-extra.ts:170 | No direct main import found |
| POST | /api/auth/logout | server/routes/auth-extra.ts:216 | No direct main import found |
| DELETE | /api/auth/delete-account | server/routes/auth-extra.ts:222 | No direct main import found |
| DELETE | /api/user/life-system/reset | server/routes/auth-extra.ts:256 | No direct main import found |
| GET | /api/auth/me | server/routes/auth-extra.ts:294 | No direct main import found |
| POST | /api/billing/webhook | server/routes/billing.ts:104 | Main/direct-import candidate |
| GET | /api/billing/status | server/routes/billing.ts:191 | Main/direct-import candidate |
| POST | /api/billing/checkout | server/routes/billing.ts:233 | Main/direct-import candidate |
| POST | /api/billing/portal | server/routes/billing.ts:266 | Main/direct-import candidate |
| POST | /api/billing/restore | server/routes/billing.ts:288 | Main/direct-import candidate |
| GET | /api/browse/entertainment | server/routes/browse-misc.ts:12 | No direct main import found |
| GET | /api/browse/activities | server/routes/browse-misc.ts:87 | No direct main import found |
| GET | /api/browse/learning | server/routes/browse-misc.ts:159 | No direct main import found |
| GET | /api/calendar | server/routes/calendar-routes.ts:17 | No direct main import found |
| GET | /api/calendar/ical-token | server/routes/calendar-routes.ts:70 | No direct main import found |
| GET | /api/ical/:token | server/routes/calendar-routes.ts:77 | No direct main import found |
| GET | /api/calendar/:id | server/routes/calendar-routes.ts:121 | No direct main import found |
| POST | /api/calendar | server/routes/calendar-routes.ts:133 | No direct main import found |
| PATCH | /api/calendar/:id | server/routes/calendar-routes.ts:146 | No direct main import found |
| DELETE | /api/calendar/:id | server/routes/calendar-routes.ts:158 | No direct main import found |
| GET | /api/calendar/:eventId/tasks | server/routes/calendar-routes.ts:171 | No direct main import found |
| POST | /api/calendar/:eventId/tasks | server/routes/calendar-routes.ts:180 | No direct main import found |
| PATCH | /api/calendar/tasks/:taskId | server/routes/calendar-routes.ts:195 | No direct main import found |
| DELETE | /api/calendar/tasks/:taskId | server/routes/calendar-routes.ts:205 | No direct main import found |
| POST | /api/calendar/:eventId/suggest-tasks | server/routes/calendar-routes.ts:215 | No direct main import found |
| GET | /api/ai/status | server/routes/checkin-status.ts:12 | No direct main import found |
| GET | /api/ai/insights | server/routes/checkin-status.ts:21 | No direct main import found |
| GET | /api/weekly-checkin/state | server/routes/checkin-status.ts:33 | No direct main import found |
| POST | /api/weekly-checkin/start | server/routes/checkin-status.ts:67 | No direct main import found |
| GET | /api/weekly-checkin/:weekNumber | server/routes/checkin-status.ts:87 | No direct main import found |
| POST | /api/weekly-checkin/:weekNumber/save | server/routes/checkin-status.ts:102 | No direct main import found |
| GET | /api/checkins | server/routes/checkins-blueprint.ts:11 | No direct main import found |
| GET | /api/progress | server/routes/checkins-blueprint.ts:17 | No direct main import found |
| GET | /api/insight | server/routes/checkins-blueprint.ts:30 | No direct main import found |
| POST | /api/insights/analyze | server/routes/checkins-blueprint.ts:66 | No direct main import found |
| GET | /api/blueprint | server/routes/checkins-blueprint.ts:101 | No direct main import found |
| PATCH | /api/blueprint | server/routes/checkins-blueprint.ts:132 | No direct main import found |
| POST | /api/blueprint/baseline | server/routes/checkins-blueprint.ts:146 | No direct main import found |
| POST | /api/blueprint/signals | server/routes/checkins-blueprint.ts:171 | No direct main import found |
| GET | /api/blueprint/actions | server/routes/checkins-blueprint.ts:196 | No direct main import found |
| POST | /api/blueprint/actions | server/routes/checkins-blueprint.ts:210 | No direct main import found |
| PATCH | /api/blueprint/actions/:id | server/routes/checkins-blueprint.ts:229 | No direct main import found |
| DELETE | /api/blueprint/actions/:id | server/routes/checkins-blueprint.ts:247 | No direct main import found |
| POST | /api/blueprint/support | server/routes/checkins-blueprint.ts:256 | No direct main import found |
| GET | /api/blueprint/reflections | server/routes/checkins-blueprint.ts:281 | No direct main import found |
| POST | /api/blueprint/reflections | server/routes/checkins-blueprint.ts:295 | No direct main import found |
| PATCH | /api/blueprint/reflections/:id | server/routes/checkins-blueprint.ts:314 | No direct main import found |
| DELETE | /api/blueprint/reflections/:id | server/routes/checkins-blueprint.ts:332 | No direct main import found |
| GET | /api/routines | server/routes/checkins-blueprint.ts:341 | No direct main import found |
| POST | /api/routines | server/routes/checkins-blueprint.ts:350 | No direct main import found |
| PATCH | /api/routines/:id | server/routes/checkins-blueprint.ts:363 | No direct main import found |
| DELETE | /api/routines/:id | server/routes/checkins-blueprint.ts:377 | No direct main import found |
| GET | /api/community/profile | server/routes/community.ts:162 | Main/direct-import candidate |
| PUT | /api/community/profile | server/routes/community.ts:182 | Main/direct-import candidate |
| DELETE | /api/community/profile | server/routes/community.ts:211 | Main/direct-import candidate |
| GET | /api/community/boards | server/routes/community.ts:225 | Main/direct-import candidate |
| GET | /api/community/boards/:slug/posts | server/routes/community.ts:253 | Main/direct-import candidate |
| POST | /api/community/boards/:slug/posts | server/routes/community.ts:321 | Main/direct-import candidate |
| GET | /api/community/posts/:id | server/routes/community.ts:353 | Main/direct-import candidate |
| POST | /api/community/posts/:id/replies | server/routes/community.ts:430 | Main/direct-import candidate |
| DELETE | /api/community/posts/:id | server/routes/community.ts:493 | Main/direct-import candidate |
| DELETE | /api/community/replies/:id | server/routes/community.ts:517 | Main/direct-import candidate |
| POST | /api/community/reactions/toggle | server/routes/community.ts:554 | Main/direct-import candidate |
| POST | /api/community/reports | server/routes/community.ts:645 | Main/direct-import candidate |
| POST | /api/community/blocks | server/routes/community.ts:671 | Main/direct-import candidate |
| DELETE | /api/community/blocks/:blockedUserId | server/routes/community.ts:693 | Main/direct-import candidate |
| GET | /api/community/reports | server/routes/community.ts:711 | Main/direct-import candidate |
| GET | /api/my-plan | server/routes/content-feed.ts:11 | No direct main import found |
| GET | /api/wellness-content | server/routes/content-feed.ts:70 | No direct main import found |
| GET | /api/wellness-content/:id | server/routes/content-feed.ts:79 | No direct main import found |
| GET | /api/saved-content | server/routes/content-feed.ts:92 | No direct main import found |
| POST | /api/saved-content | server/routes/content-feed.ts:101 | No direct main import found |
| PATCH | /api/saved-content/:id | server/routes/content-feed.ts:117 | No direct main import found |
| DELETE | /api/saved-content/:id | server/routes/content-feed.ts:133 | No direct main import found |
| POST | /api/feed-interactions | server/routes/content-feed.ts:149 | No direct main import found |
| GET | /api/feed-interactions/not-interested | server/routes/content-feed.ts:165 | No direct main import found |
| POST | /api/feed/add-to-schedule | server/routes/content-feed.ts:178 | No direct main import found |
| POST | /api/explore/youtube | server/routes/content-feed.ts:279 | No direct main import found |
| POST | /api/explore/articles | server/routes/content-feed.ts:336 | No direct main import found |
| POST | /api/explore/exercises | server/routes/content-feed.ts:392 | No direct main import found |
| GET | /api/explore/suggestions | server/routes/content-feed.ts:455 | No direct main import found |
| GET | /api/conversations | server/routes/conversations.ts:38 | No direct main import found |
| POST | /api/conversations | server/routes/conversations.ts:48 | No direct main import found |
| POST | /api/conversations/sync | server/routes/conversations.ts:64 | No direct main import found |
| GET | /api/conversations/:id | server/routes/conversations.ts:110 | No direct main import found |
| PATCH | /api/conversations/:id | server/routes/conversations.ts:123 | No direct main import found |
| DELETE | /api/conversations/:id | server/routes/conversations.ts:140 | No direct main import found |
| GET | /api/sync/sessions | server/routes/conversations.ts:154 | No direct main import found |
| GET | /api/sync/sessions/active | server/routes/conversations.ts:164 | No direct main import found |
| POST | /api/sync/sessions | server/routes/conversations.ts:192 | No direct main import found |
| GET | /api/sync/sessions/:id | server/routes/conversations.ts:210 | No direct main import found |
| PATCH | /api/sync/sessions/:id | server/routes/conversations.ts:224 | No direct main import found |
| POST | /api/sync/items | server/routes/conversations.ts:237 | No direct main import found |
| PATCH | /api/sync/items/:id | server/routes/conversations.ts:254 | No direct main import found |
| POST | /api/sync/items/group/:sessionId/:groupKey/accept | server/routes/conversations.ts:270 | No direct main import found |
| POST | /api/sync/items/group/:sessionId/:groupKey/reject | server/routes/conversations.ts:305 | No direct main import found |
| POST | /api/interactions | server/routes/conversations.ts:319 | No direct main import found |
| GET | /api/patterns | server/routes/conversations.ts:334 | No direct main import found |
| GET | /api/daily-checkins/today | server/routes/daily-checkins.ts:31 | No direct main import found |
| GET | /api/daily-checkins/recent | server/routes/daily-checkins.ts:47 | No direct main import found |
| GET | /api/daily-checkins | server/routes/daily-checkins.ts:67 | No direct main import found |
| POST | /api/daily-checkins | server/routes/daily-checkins.ts:78 | No direct main import found |
| GET | /api/dashboard | server/routes/dashboard.ts:13 | No direct main import found |
| GET | /api/proactive/nudges | server/routes/dashboard.ts:34 | No direct main import found |
| GET | /api/proactive/briefing | server/routes/dashboard.ts:45 | No direct main import found |
| POST | /api/ai/chips | server/routes/dashboard.ts:57 | No direct main import found |
| PATCH | /api/dimension-systems/:id | server/routes/dimensions-config.ts:14 | Main/direct-import candidate |
| PATCH | /api/wellness-preferences/:id | server/routes/dimensions-config.ts:29 | Main/direct-import candidate |
| PATCH | /api/cosmic/consent | server/routes/dimensions-config.ts:51 | Main/direct-import candidate |
| PATCH | /api/user-values-rules/:id | server/routes/dimensions-config.ts:84 | Main/direct-import candidate |
| PATCH | /api/feature-settings/:id | server/routes/dimensions-config.ts:103 | Main/direct-import candidate |
| GET | /api/pillar-checkins | server/routes/dimensions-config.ts:119 | Main/direct-import candidate |
| GET | /api/pillar-checkins/latest | server/routes/dimensions-config.ts:133 | Main/direct-import candidate |
| POST | /api/pillar-checkins | server/routes/dimensions-config.ts:144 | Main/direct-import candidate |
| GET | /api/discover/feed | server/routes/discover-feed.ts:14 | No direct main import found |
| POST | /api/documents/upload | server/routes/documents.ts:15 | No direct main import found |
| POST | /api/documents/:id/analyze | server/routes/documents.ts:84 | No direct main import found |
| GET | /api/documents/:id | server/routes/documents.ts:178 | No direct main import found |
| PATCH | /api/documents/:id/items | server/routes/documents.ts:196 | No direct main import found |
| POST | /api/documents/:id/commit | server/routes/documents.ts:219 | No direct main import found |
| GET | /api/documents | server/routes/documents.ts:360 | No direct main import found |
| POST | /api/dw/processConversation | server/routes/dw-process.ts:15 | No direct main import found |
| POST | /api/dw/processConversation/preview | server/routes/dw-process.ts:79 | No direct main import found |
| GET | /api/dw/latestInsight | server/routes/dw-process.ts:100 | No direct main import found |
| GET | /api/dw/insights | server/routes/dw-process.ts:112 | No direct main import found |
| GET | /api/dw/latestJournal | server/routes/dw-process.ts:125 | No direct main import found |
| GET | /api/dw/journalEntries | server/routes/dw-process.ts:137 | No direct main import found |
| GET | /api/dw/followups | server/routes/dw-process.ts:150 | No direct main import found |
| PATCH | /api/dw/followups/:id | server/routes/dw-process.ts:164 | No direct main import found |
| POST | /api/elevation-plan-actions/:id/add-to-calendar | server/routes/elevation-actions.ts:12 | No direct main import found |
| DELETE | /api/elevation-plan-actions/:id/remove-from-calendar | server/routes/elevation-actions.ts:64 | No direct main import found |
| POST | /api/elevation-plan-actions/:id/add-to-tasks | server/routes/elevation-actions.ts:86 | No direct main import found |
| DELETE | /api/elevation-plan-actions/:id/remove-from-tasks | server/routes/elevation-actions.ts:128 | No direct main import found |
| GET | /api/elevation/check | server/routes/elevation-check.ts:14 | No direct main import found |
| POST | /api/elevation/check | server/routes/elevation-check.ts:35 | No direct main import found |
| POST | /api/elevation-plans/preview | server/routes/elevation-plans.ts:17 | No direct main import found |
| POST | /api/elevation-plans/draft | server/routes/elevation-plans.ts:34 | No direct main import found |
| GET | /api/elevation-plans/active | server/routes/elevation-plans.ts:147 | No direct main import found |
| GET | /api/elevation-plans | server/routes/elevation-plans.ts:164 | No direct main import found |
| GET | /api/elevation-plans/:id | server/routes/elevation-plans.ts:177 | No direct main import found |
| PATCH | /api/elevation-plans/:id | server/routes/elevation-plans.ts:194 | No direct main import found |
| PATCH | /api/elevation-plan-actions/:id | server/routes/elevation-plans.ts:270 | No direct main import found |
| GET | /api/energy-practices | server/routes/energy-transmutation.ts:17 | Main/direct-import candidate |
| POST | /api/energy-practices/transmute | server/routes/energy-transmutation.ts:34 | Main/direct-import candidate |
| PATCH | /api/energy-practices/:id | server/routes/energy-transmutation.ts:88 | Main/direct-import candidate |
| GET | /api/execution | server/routes/execution.ts:25 | No direct main import found |
| GET | /api/execution/summary | server/routes/execution.ts:31 | No direct main import found |
| GET | /api/execution/sources | server/routes/execution.ts:32 | No direct main import found |
| GET | /api/execution/export | server/routes/execution.ts:33 | No direct main import found |
| GET | /api/execution/jobs/:id | server/routes/execution.ts:34 | No direct main import found |
| POST | /api/execution/jobs | server/routes/execution.ts:35 | No direct main import found |
| POST | /api/execution/jobs/:id/command | server/routes/execution.ts:39 | No direct main import found |
| POST | /api/execution/jobs/:id/run | server/routes/execution.ts:40 | No direct main import found |
| PUT | /api/execution/preferences | server/routes/execution.ts:46 | No direct main import found |
| GET | /api/coach-mode | server/routes/experience-state.ts:30 | Main/direct-import candidate |
| PATCH | /api/coach-mode | server/routes/experience-state.ts:41 | Main/direct-import candidate |
| GET | /api/transformation | server/routes/experience-state.ts:63 | Main/direct-import candidate |
| GET | /api/feed | server/routes/experience-state.ts:72 | Main/direct-import candidate |
| GET | /api/feed/interactions | server/routes/experience-state.ts:245 | Main/direct-import candidate |
| POST | /api/feed/interactions | server/routes/experience-state.ts:258 | Main/direct-import candidate |
| PATCH | /api/reminders/:id/response-state | server/routes/experience-state.ts:293 | Main/direct-import candidate |
| GET | /api/tours/:tourId/progress | server/routes/experience-state.ts:349 | Main/direct-import candidate |
| PUT | /api/tours/:tourId/progress | server/routes/experience-state.ts:359 | Main/direct-import candidate |
| GET | /api/whats-new/state | server/routes/experience-state.ts:383 | Main/direct-import candidate |
| POST | /api/whats-new/state | server/routes/experience-state.ts:398 | Main/direct-import candidate |
| POST | /api/feedback | server/routes/feedback.ts:13 | No direct main import found |
| POST | /api/support/report | server/routes/feedback.ts:67 | No direct main import found |
| GET | /api/finance/accounts | server/routes/finances.ts:80 | Main/direct-import candidate |
| POST | /api/finance/accounts | server/routes/finances.ts:91 | Main/direct-import candidate |
| PATCH | /api/finance/accounts/:id | server/routes/finances.ts:104 | Main/direct-import candidate |
| DELETE | /api/finance/accounts/:id | server/routes/finances.ts:118 | Main/direct-import candidate |
| GET | /api/finance/transactions | server/routes/finances.ts:130 | Main/direct-import candidate |
| POST | /api/finance/transactions | server/routes/finances.ts:145 | Main/direct-import candidate |
| PATCH | /api/finance/transactions/:id | server/routes/finances.ts:168 | Main/direct-import candidate |
| DELETE | /api/finance/transactions/:id | server/routes/finances.ts:202 | Main/direct-import candidate |
| GET | /api/finance/budgets | server/routes/finances.ts:214 | Main/direct-import candidate |
| POST | /api/finance/budgets | server/routes/finances.ts:233 | Main/direct-import candidate |
| DELETE | /api/finance/budgets/:id | server/routes/finances.ts:246 | Main/direct-import candidate |
| GET | /api/finance/holdings | server/routes/finances.ts:258 | Main/direct-import candidate |
| POST | /api/finance/holdings | server/routes/finances.ts:269 | Main/direct-import candidate |
| PATCH | /api/finance/holdings/:id | server/routes/finances.ts:282 | Main/direct-import candidate |
| DELETE | /api/finance/holdings/:id | server/routes/finances.ts:296 | Main/direct-import candidate |
| GET | /api/finance/goals | server/routes/finances.ts:308 | Main/direct-import candidate |
| POST | /api/finance/goals | server/routes/finances.ts:319 | Main/direct-import candidate |
| PATCH | /api/finance/goals/:id | server/routes/finances.ts:336 | Main/direct-import candidate |
| DELETE | /api/finance/goals/:id | server/routes/finances.ts:350 | Main/direct-import candidate |
| GET | /api/finance/goal-rules | server/routes/finances.ts:363 | Main/direct-import candidate |
| POST | /api/finance/goal-rules | server/routes/finances.ts:375 | Main/direct-import candidate |
| PATCH | /api/finance/goal-rules/:id | server/routes/finances.ts:395 | Main/direct-import candidate |
| DELETE | /api/finance/goal-rules/:id | server/routes/finances.ts:409 | Main/direct-import candidate |
| GET | /api/finance/net-worth | server/routes/finances.ts:421 | Main/direct-import candidate |
| GET | /api/finance/summary | server/routes/finances.ts:433 | Main/direct-import candidate |
| POST | /api/finance/chat | server/routes/finances.ts:497 | Main/direct-import candidate |
| POST | /api/finance/refresh-quotes | server/routes/finances.ts:563 | Main/direct-import candidate |
| GET | /api/goals | server/routes/goals-habits.ts:9 | No direct main import found |
| GET | /api/goals/progress-data | server/routes/goals-habits.ts:15 | No direct main import found |
| POST | /api/goals | server/routes/goals-habits.ts:135 | No direct main import found |
| PATCH | /api/goals/:id | server/routes/goals-habits.ts:166 | No direct main import found |
| DELETE | /api/goals/:id | server/routes/goals-habits.ts:185 | No direct main import found |
| GET | /api/habits | server/routes/goals-habits.ts:198 | No direct main import found |
| POST | /api/habits | server/routes/goals-habits.ts:210 | No direct main import found |
| PATCH | /api/habits/:id | server/routes/goals-habits.ts:241 | No direct main import found |
| DELETE | /api/habits/:id | server/routes/goals-habits.ts:287 | No direct main import found |
| POST | /api/habits/:id/log | server/routes/goals-habits.ts:300 | No direct main import found |
| POST | /api/habits/:id/toggle | server/routes/goals-habits.ts:314 | No direct main import found |
| GET | /api/mood | server/routes/goals-habits.ts:347 | No direct main import found |
| GET | /api/mood/today | server/routes/goals-habits.ts:352 | No direct main import found |
| POST | /api/mood | server/routes/goals-habits.ts:357 | No direct main import found |
| GET | /api/schedule | server/routes/goals-habits.ts:369 | No direct main import found |
| POST | /api/schedule | server/routes/goals-habits.ts:374 | No direct main import found |
| PATCH | /api/schedule/:id | server/routes/goals-habits.ts:386 | No direct main import found |
| DELETE | /api/schedule/:id | server/routes/goals-habits.ts:405 | No direct main import found |
| GET | /api/group-challenges | server/routes/group-challenges.ts:84 | Main/direct-import candidate |
| GET | /api/group-challenges/:id | server/routes/group-challenges.ts:131 | Main/direct-import candidate |
| POST | /api/group-challenges/:id/join | server/routes/group-challenges.ts:213 | Main/direct-import candidate |
| POST | /api/group-challenges/:id/leave | server/routes/group-challenges.ts:259 | Main/direct-import candidate |
| POST | /api/group-challenges/:id/checkin | server/routes/group-challenges.ts:282 | Main/direct-import candidate |
| POST | /api/group-challenges/:id/discussion | server/routes/group-challenges.ts:409 | Main/direct-import candidate |
| POST | /api/group-challenges | server/routes/group-challenges.ts:513 | Main/direct-import candidate |
| POST | /api/group-challenges/suggest | server/routes/group-challenges.ts:549 | Main/direct-import candidate |
| POST | path + "/schedule" | server/routes/guided-workout.ts:17 | No direct main import found |
| GET | path | server/routes/guided-workout.ts:65 | No direct main import found |
| POST | path | server/routes/guided-workout.ts:90 | No direct main import found |
| GET | /api/workout-sessions/analytics | server/routes/health-metrics.ts:9 | No direct main import found |
| POST | /api/push/subscribe | server/routes/health-metrics.ts:62 | No direct main import found |
| DELETE | /api/push/subscribe | server/routes/health-metrics.ts:83 | No direct main import found |
| GET | /api/push/vapid-key | server/routes/health-metrics.ts:98 | No direct main import found |
| GET | /api/health-metrics | server/routes/health-metrics.ts:104 | No direct main import found |
| POST | /api/health-metrics | server/routes/health-metrics.ts:132 | No direct main import found |
| DELETE | /api/health-metrics/:id | server/routes/health-metrics.ts:164 | No direct main import found |
| POST | /api/search | server/routes/helpers-routes.ts:9 | No direct main import found |
| POST | /api/ingredient-substitutes | server/routes/helpers-routes.ts:36 | No direct main import found |
| POST | /api/alternatives | server/routes/helpers-routes.ts:55 | No direct main import found |
| POST | /api/ai/cook-session | server/routes/helpers-routes.ts:82 | No direct main import found |
| GET | /api/household-cleaning-tasks | server/routes/household.ts:10 | No direct main import found |
| POST | /api/household-cleaning-tasks | server/routes/household.ts:21 | No direct main import found |
| PATCH | /api/household-cleaning-tasks/:id | server/routes/household.ts:38 | No direct main import found |
| DELETE | /api/household-cleaning-tasks/:id | server/routes/household.ts:53 | No direct main import found |
| GET | /api/household-laundry-schedule | server/routes/household.ts:66 | No direct main import found |
| POST | /api/household-laundry-schedule | server/routes/household.ts:77 | No direct main import found |
| PATCH | /api/household-laundry-schedule/:id | server/routes/household.ts:94 | No direct main import found |
| DELETE | /api/household-laundry-schedule/:id | server/routes/household.ts:109 | No direct main import found |
| POST | /api/import/upload | server/routes/import-routes.ts:15 | No direct main import found |
| POST | /api/import/analyze/:documentId | server/routes/import-routes.ts:83 | No direct main import found |
| POST | /api/import/commit/:documentId | server/routes/import-routes.ts:113 | No direct main import found |
| POST | /api/import/workout/:documentId | server/routes/import-routes.ts:189 | No direct main import found |
| POST | /api/import/calendar/:documentId | server/routes/import-routes.ts:245 | No direct main import found |
| POST | /api/imports/chatgpt-export | server/routes/imports-chat.ts:238 | Main/direct-import candidate |
| POST | /api/imports/chatgpt-export/commit | server/routes/imports-chat.ts:288 | Main/direct-import candidate |
| POST | /api/imports/raw-paste | server/routes/imports-chat.ts:331 | Main/direct-import candidate |
| GET | /api/imports | server/routes/imports-chat.ts:356 | Main/direct-import candidate |
| GET | /api/imports/:id | server/routes/imports-chat.ts:367 | Main/direct-import candidate |
| DELETE | /api/imports/:id | server/routes/imports-chat.ts:378 | Main/direct-import candidate |
| PATCH | /api/imports/:id/project | server/routes/imports-chat.ts:390 | Main/direct-import candidate |
| POST | /api/imports/:id/continue | server/routes/imports-chat.ts:457 | Main/direct-import candidate |
| GET | path | server/routes/knowledge.ts:23 | No direct main import found |
| GET | path+"/targets" | server/routes/knowledge.ts:24 | No direct main import found |
| GET | path+"/health" | server/routes/knowledge.ts:25 | No direct main import found |
| GET | path+"/export" | server/routes/knowledge.ts:26 | No direct main import found |
| POST | path+"/search" | server/routes/knowledge.ts:28 | No direct main import found |
| POST | path+"/sources" | server/routes/knowledge.ts:32 | No direct main import found |
| GET | path+"/sources/:id" | server/routes/knowledge.ts:33 | No direct main import found |
| PUT | path+"/sources/:id" | server/routes/knowledge.ts:34 | No direct main import found |
| DELETE | path+"/sources/:id" | server/routes/knowledge.ts:35 | No direct main import found |
| POST | path+"/sources/:id/sync" | server/routes/knowledge.ts:36 | No direct main import found |
| POST | path+"/sources/:id/links" | server/routes/knowledge.ts:40 | No direct main import found |
| DELETE | path+"/sources/:id/links/:link" | server/routes/knowledge.ts:44 | No direct main import found |
| POST | path+"/workers/check" | server/routes/knowledge.ts:45 | No direct main import found |
| POST | knowledgeOAuthPath+"/:provider/google" | server/routes/knowledge.ts:51 | No direct main import found |
| GET | knowledgeOAuthPath+"/:provider/callback" | server/routes/knowledge.ts:59 | No direct main import found |
| POST | knowledgeOAuthPath+"/github/token" | server/routes/knowledge.ts:74 | No direct main import found |
| DELETE | knowledgeOAuthPath+"/:provider" | server/routes/knowledge.ts:79 | No direct main import found |
| GET | /api/learning-profile | server/routes/learning-profile.ts:12 | No direct main import found |
| PATCH | /api/learning-profile | server/routes/learning-profile.ts:38 | No direct main import found |
| POST | /api/learning-profile/reset | server/routes/learning-profile.ts:54 | No direct main import found |
| POST | /api/learning-profile/auto-update | server/routes/learning-profile.ts:67 | No direct main import found |
| GET | /api/learning-threads/link-targets | server/routes/learning-threads.ts:66 | Main/direct-import candidate |
| GET | /api/learning-threads | server/routes/learning-threads.ts:76 | Main/direct-import candidate |
| GET | /api/learning-threads/:id | server/routes/learning-threads.ts:89 | Main/direct-import candidate |
| POST | /api/learning-threads | server/routes/learning-threads.ts:102 | Main/direct-import candidate |
| PATCH | /api/learning-threads/:id | server/routes/learning-threads.ts:130 | Main/direct-import candidate |
| DELETE | /api/learning-threads/:id | server/routes/learning-threads.ts:157 | Main/direct-import candidate |
| GET | /api/level-progress | server/routes/level-progress.ts:20 | Main/direct-import candidate |
| GET | /api/level-progress/trends | server/routes/level-progress.ts:38 | Main/direct-import candidate |
| GET | /api/level-progress/review | server/routes/level-progress.ts:50 | Main/direct-import candidate |
| GET | path | server/routes/life-calendar.ts:16 | No direct main import found |
| POST | path+"/connect" | server/routes/life-calendar.ts:17 | No direct main import found |
| GET | path+"/callback" | server/routes/life-calendar.ts:29 | No direct main import found |
| GET | path+"/sources" | server/routes/life-calendar.ts:40 | No direct main import found |
| PUT | path+"/selection" | server/routes/life-calendar.ts:43 | No direct main import found |
| POST | path+"/refresh" | server/routes/life-calendar.ts:47 | No direct main import found |
| DELETE | path | server/routes/life-calendar.ts:50 | No direct main import found |
| GET | path | server/routes/life-os.ts:15 | No direct main import found |
| GET | path+"/export" | server/routes/life-os.ts:20 | No direct main import found |
| POST | path+"/preview" | server/routes/life-os.ts:23 | No direct main import found |
| POST | path+"/import" | server/routes/life-os.ts:29 | No direct main import found |
| PUT | path+"/outcome" | server/routes/life-os.ts:34 | No direct main import found |
| GET | path+"/content/:day" | server/routes/life-os.ts:40 | No direct main import found |
| POST | /api/life-system/extract | server/routes/life-system-extract.ts:12 | No direct main import found |
| POST | /api/life-system/save-items | server/routes/life-system-extract.ts:101 | No direct main import found |
| POST | /api/life-system/import/parse | server/routes/life-system-import.ts:11 | No direct main import found |
| POST | /api/life-system/import/apply | server/routes/life-system-import.ts:30 | No direct main import found |
| POST | /api/life-system/import/check-conflicts | server/routes/life-system-import.ts:572 | No direct main import found |
| GET | /api/life-system/taxonomy | server/routes/life-system-pillars.ts:359 | Main/direct-import candidate |
| GET | /api/life-system/starter-template | server/routes/life-system-pillars.ts:363 | Main/direct-import candidate |
| GET | /api/life-system/pillars | server/routes/life-system-pillars.ts:368 | Main/direct-import candidate |
| PUT | /api/life-system/pillars | server/routes/life-system-pillars.ts:399 | Main/direct-import candidate |
| PATCH | /api/life-system/pillars/:pillarId | server/routes/life-system-pillars.ts:422 | Main/direct-import candidate |
| POST | /api/life-system/adopt-starter | server/routes/life-system-pillars.ts:461 | Main/direct-import candidate |
| POST | /api/life-system/projects | server/routes/life-system-pillars.ts:531 | Main/direct-import candidate |
| PATCH | /api/life-system/projects/:id | server/routes/life-system-pillars.ts:554 | Main/direct-import candidate |
| DELETE | /api/life-system/projects/:id | server/routes/life-system-pillars.ts:569 | Main/direct-import candidate |
| POST | /api/life-system/document/generate | server/routes/life-system-pillars.ts:582 | Main/direct-import candidate |
| POST | /api/life-system/pillars/:pillarId/converse | server/routes/life-system-pillars.ts:604 | Main/direct-import candidate |
| GET | /api/life-system/document | server/routes/life-system-pillars.ts:770 | Main/direct-import candidate |
| POST | /api/local-resources/search | server/routes/local-resources.ts:7 | No direct main import found |
| POST | /api/tts | server/routes/media-misc.ts:13 | No direct main import found |
| POST | /api/transcribe | server/routes/media-misc.ts:48 | No direct main import found |
| POST | /api/assistant/log | server/routes/media-misc.ts:106 | No direct main import found |
| GET | /api/browse/music | server/routes/music-explain.ts:11 | No direct main import found |
| POST | /api/ai/explain | server/routes/music-explain.ts:83 | No direct main import found |
| POST | /api/ai/fix-transcript | server/routes/music-explain.ts:117 | No direct main import found |
| GET | /api/notifications | server/routes/notifications.ts:9 | No direct main import found |
| GET | /api/notifications/count | server/routes/notifications.ts:19 | No direct main import found |
| PUT | /api/notifications/:id/read | server/routes/notifications.ts:28 | No direct main import found |
| PUT | /api/notifications/read-all | server/routes/notifications.ts:37 | No direct main import found |
| DELETE | /api/notifications/:id | server/routes/notifications.ts:46 | No direct main import found |
| POST | /api/notifications/dw-daily | server/routes/notifications.ts:56 | No direct main import found |
| POST | /api/onboarding/restart | server/routes/onboarding.ts:301 | Main/direct-import candidate |
| POST | /api/onboarding/complete | server/routes/onboarding.ts:313 | Main/direct-import candidate |
| POST | /api/onboarding/voice-complete | server/routes/onboarding.ts:408 | Main/direct-import candidate |
| GET | /api/onboarding/profile | server/routes/onboarding.ts:631 | Main/direct-import candidate |
| POST | /api/onboarding/prioritization | server/routes/onboarding.ts:647 | Main/direct-import candidate |
| POST | /api/onboarding/accept-suggestions | server/routes/onboarding.ts:781 | Main/direct-import candidate |
| GET | /api/onboarding/next-prompt | server/routes/onboarding.ts:1019 | Main/direct-import candidate |
| POST | /api/onboarding/dismiss-prompt | server/routes/onboarding.ts:1056 | Main/direct-import candidate |
| POST | /api/operating-cycle/adjust-day | server/routes/operating-cycle.ts:28 | No direct main import found |
| GET | /api/operating-cycle/proactive | server/routes/operating-cycle.ts:35 | No direct main import found |
| PUT | /api/operating-cycle/proactive | server/routes/operating-cycle.ts:40 | No direct main import found |
| GET | /api/operating-cycle | server/routes/operating-cycle.ts:50 | No direct main import found |
| GET | /api/operating-cycle/agenda | server/routes/operating-cycle.ts:65 | No direct main import found |
| POST | /api/operating-cycle/actions | server/routes/operating-cycle.ts:78 | No direct main import found |
| POST | /api/auth/forgot-password | server/routes/password-reset.ts:14 | No direct main import found |
| POST | /api/auth/reset-password | server/routes/password-reset.ts:48 | No direct main import found |
| GET | /api/auth/verify-reset-token | server/routes/password-reset.ts:83 | No direct main import found |
| GET | /api/plaid/status | server/routes/plaid.ts:35 | Main/direct-import candidate |
| POST | /api/plaid/link-token | server/routes/plaid.ts:62 | Main/direct-import candidate |
| POST | /api/plaid/exchange | server/routes/plaid.ts:81 | Main/direct-import candidate |
| POST | /api/plaid/sync | server/routes/plaid.ts:128 | Main/direct-import candidate |
| POST | /api/plaid/webhook | server/routes/plaid.ts:154 | Main/direct-import candidate |
| DELETE | /api/plaid/items/:id | server/routes/plaid.ts:250 | Main/direct-import candidate |
| GET | /api/meal-plans | server/routes/plans-shopping.ts:8 | No direct main import found |
| PATCH | /api/meal-plans/:id | server/routes/plans-shopping.ts:18 | No direct main import found |
| GET | /api/meal-plans/:id/meals | server/routes/plans-shopping.ts:39 | No direct main import found |
| PATCH | /api/meals/:id | server/routes/plans-shopping.ts:53 | No direct main import found |
| GET | /api/import/drafts | server/routes/plans-shopping.ts:84 | No direct main import found |
| GET | /api/workout-plans | server/routes/plans-shopping.ts:96 | No direct main import found |
| GET | /api/workout-plans/:id | server/routes/plans-shopping.ts:105 | No direct main import found |
| POST | /api/workout-plans | server/routes/plans-shopping.ts:117 | No direct main import found |
| PATCH | /api/workout-plans/:id | server/routes/plans-shopping.ts:134 | No direct main import found |
| DELETE | /api/workout-plans/:id | server/routes/plans-shopping.ts:159 | No direct main import found |
| GET | /api/workout-plans/:id/exercises | server/routes/plans-shopping.ts:172 | No direct main import found |
| GET | /api/exercises | server/routes/plans-shopping.ts:185 | No direct main import found |
| PATCH | /api/exercises/:id | server/routes/plans-shopping.ts:194 | No direct main import found |
| GET | /api/workout-sessions | server/routes/plans-shopping.ts:229 | No direct main import found |
| GET | /api/workout-sessions/:id | server/routes/plans-shopping.ts:238 | No direct main import found |
| POST | /api/workout-sessions | server/routes/plans-shopping.ts:251 | No direct main import found |
| PATCH | /api/workout-sessions/:id | server/routes/plans-shopping.ts:276 | No direct main import found |
| DELETE | /api/workout-sessions/:id | server/routes/plans-shopping.ts:320 | No direct main import found |
| PUT | /api/workout-sessions/:id/steps/:stepIndex | server/routes/plans-shopping.ts:334 | No direct main import found |
| GET | /api/meal-prep-preferences | server/routes/plans-shopping.ts:375 | No direct main import found |
| POST | /api/meal-prep-preferences | server/routes/plans-shopping.ts:386 | No direct main import found |
| GET | /api/shopping-lists | server/routes/plans-shopping.ts:406 | No direct main import found |
| GET | /api/shopping-lists/:id | server/routes/plans-shopping.ts:417 | No direct main import found |
| POST | /api/shopping-lists | server/routes/plans-shopping.ts:432 | No direct main import found |
| PATCH | /api/shopping-lists/:id | server/routes/plans-shopping.ts:460 | No direct main import found |
| DELETE | /api/shopping-lists/:id | server/routes/plans-shopping.ts:475 | No direct main import found |
| POST | /api/shopping-lists/:id/items | server/routes/plans-shopping.ts:490 | No direct main import found |
| PATCH | /api/shopping-lists/:listId/items/:itemId | server/routes/plans-shopping.ts:532 | No direct main import found |
| DELETE | /api/shopping-lists/:listId/items/:itemId | server/routes/plans-shopping.ts:547 | No direct main import found |
| POST | /api/shopping-lists/generate-from-plan/:planId | server/routes/plans-shopping.ts:562 | No direct main import found |
| GET | /api/plans | server/routes/plans.ts:280 | Main/direct-import candidate |
| POST | /api/plans | server/routes/plans.ts:290 | Main/direct-import candidate |
| GET | /api/plans/:id | server/routes/plans.ts:352 | Main/direct-import candidate |
| PATCH | /api/plans/:id | server/routes/plans.ts:363 | Main/direct-import candidate |
| DELETE | /api/plans/:id | server/routes/plans.ts:381 | Main/direct-import candidate |
| GET | /api/plans/:id/milestones | server/routes/plans.ts:393 | Main/direct-import candidate |
| POST | /api/plans/:id/milestones | server/routes/plans.ts:405 | Main/direct-import candidate |
| PATCH | /api/plans/:id/milestones/:milestoneId | server/routes/plans.ts:425 | Main/direct-import candidate |
| DELETE | /api/plans/:id/milestones/:milestoneId | server/routes/plans.ts:448 | Main/direct-import candidate |
| GET | /api/plans/:id/artifacts | server/routes/plans.ts:464 | Main/direct-import candidate |
| POST | /api/plans/:id/artifacts | server/routes/plans.ts:476 | Main/direct-import candidate |
| POST | /api/plans/:id/artifacts/upload | server/routes/plans.ts:573 | Main/direct-import candidate |
| GET | /api/plans/:id/artifacts/:artifactId/file | server/routes/plans.ts:642 | Main/direct-import candidate |
| DELETE | /api/plans/:id/artifacts/:artifactId | server/routes/plans.ts:670 | Main/direct-import candidate |
| GET | /api/plans/:id/chat | server/routes/plans.ts:707 | Main/direct-import candidate |
| POST | /api/plans/:id/chat | server/routes/plans.ts:719 | Main/direct-import candidate |
| POST | /api/plans/:id/suggest-milestones | server/routes/plans.ts:789 | Main/direct-import candidate |
| GET | /api/profile/lifestyle-preferences | server/routes/profile-challenges.ts:10 | No direct main import found |
| POST | /api/profile/lifestyle-preferences | server/routes/profile-challenges.ts:19 | No direct main import found |
| GET | /api/profile | server/routes/profile-challenges.ts:36 | No direct main import found |
| POST | /api/profile | server/routes/profile-challenges.ts:45 | No direct main import found |
| PATCH | /api/profile | server/routes/profile-challenges.ts:63 | No direct main import found |
| GET | /api/challenges | server/routes/profile-challenges.ts:78 | No direct main import found |
| GET | /api/challenges/:id | server/routes/profile-challenges.ts:87 | No direct main import found |
| POST | /api/challenges | server/routes/profile-challenges.ts:99 | No direct main import found |
| PATCH | /api/challenges/:id | server/routes/profile-challenges.ts:112 | No direct main import found |
| DELETE | /api/challenges/:id | server/routes/profile-challenges.ts:124 | No direct main import found |
| POST | /api/body-scans | server/routes/profile-challenges.ts:139 | No direct main import found |
| POST | /api/body-scan/analyze | server/routes/profile-challenges.ts:146 | No direct main import found |
| POST | /api/realtime/session | server/routes/realtime.ts:50 | Main/direct-import candidate |
| POST | /api/realtime/pick-mode | server/routes/realtime.ts:168 | Main/direct-import candidate |
| GET | path | server/routes/recovery.ts:17 | No direct main import found |
| GET | path+"/support" | server/routes/recovery.ts:18 | No direct main import found |
| GET | path+"/export" | server/routes/recovery.ts:19 | No direct main import found |
| PUT | path+"/support" | server/routes/recovery.ts:20 | No direct main import found |
| POST | path+"/readback" | server/routes/recovery.ts:23 | No direct main import found |
| GET | /api/people | server/routes/relationships.ts:252 | Main/direct-import candidate |
| POST | /api/people | server/routes/relationships.ts:267 | Main/direct-import candidate |
| PATCH | /api/people/:id | server/routes/relationships.ts:282 | Main/direct-import candidate |
| DELETE | /api/people/:id | server/routes/relationships.ts:299 | Main/direct-import candidate |
| GET | /api/people/interactions | server/routes/relationships.ts:314 | Main/direct-import candidate |
| POST | /api/people/interactions | server/routes/relationships.ts:335 | Main/direct-import candidate |
| DELETE | /api/people/interactions/:id | server/routes/relationships.ts:362 | Main/direct-import candidate |
| GET | /api/aliveness | server/routes/relationships.ts:382 | Main/direct-import candidate |
| POST | /api/aliveness | server/routes/relationships.ts:399 | Main/direct-import candidate |
| DELETE | /api/aliveness/:id | server/routes/relationships.ts:418 | Main/direct-import candidate |
| GET | /api/relationships/boundaries | server/routes/relationships.ts:438 | Main/direct-import candidate |
| POST | /api/relationships/boundaries | server/routes/relationships.ts:453 | Main/direct-import candidate |
| DELETE | /api/relationships/boundaries/:id | server/routes/relationships.ts:472 | Main/direct-import candidate |
| GET | /api/relationships/repairs | server/routes/relationships.ts:492 | Main/direct-import candidate |
| POST | /api/relationships/repairs | server/routes/relationships.ts:507 | Main/direct-import candidate |
| PATCH | /api/relationships/repairs/:id | server/routes/relationships.ts:526 | Main/direct-import candidate |
| DELETE | /api/relationships/repairs/:id | server/routes/relationships.ts:554 | Main/direct-import candidate |
| GET | /api/relationships/appreciations | server/routes/relationships.ts:574 | Main/direct-import candidate |
| POST | /api/relationships/appreciations | server/routes/relationships.ts:589 | Main/direct-import candidate |
| DELETE | /api/relationships/appreciations/:id | server/routes/relationships.ts:608 | Main/direct-import candidate |
| GET | /api/relationships/health/:personId | server/routes/relationships.ts:628 | Main/direct-import candidate |
| GET | /api/relationships/health | server/routes/relationships.ts:684 | Main/direct-import candidate |
| GET | /api/relationships/groups | server/routes/relationships.ts:737 | Main/direct-import candidate |
| POST | /api/relationships/groups | server/routes/relationships.ts:787 | Main/direct-import candidate |
| PATCH | /api/relationships/groups/:id | server/routes/relationships.ts:802 | Main/direct-import candidate |
| DELETE | /api/relationships/groups/:id | server/routes/relationships.ts:819 | Main/direct-import candidate |
| POST | /api/relationships/groups/:id/members | server/routes/relationships.ts:834 | Main/direct-import candidate |
| DELETE | /api/relationships/groups/:groupId/members/:memberId | server/routes/relationships.ts:886 | Main/direct-import candidate |
| GET | /api/relationships/groups/:id/items | server/routes/relationships.ts:909 | Main/direct-import candidate |
| POST | /api/relationships/groups/:id/items | server/routes/relationships.ts:951 | Main/direct-import candidate |
| DELETE | /api/relationships/groups/:groupId/items/:itemId | server/routes/relationships.ts:988 | Main/direct-import candidate |
| GET | /api/relationships/insights | server/routes/relationships.ts:1010 | Main/direct-import candidate |
| POST | /api/relationships/insights/:id/dismiss | server/routes/relationships.ts:1026 | Main/direct-import candidate |
| POST | /api/relationships/insights/refresh | server/routes/relationships.ts:1047 | Main/direct-import candidate |
| GET | /api/people/summary | server/routes/relationships.ts:1195 | Main/direct-import candidate |
| GET | /api/reminders | server/routes/reminders.ts:10 | No direct main import found |
| POST | /api/reminders | server/routes/reminders.ts:23 | No direct main import found |
| PATCH | /api/reminders/:id | server/routes/reminders.ts:39 | No direct main import found |
| POST | /api/reminders/cancel-by-source | server/routes/reminders.ts:64 | No direct main import found |
| GET | /api/role-maps | server/routes/role-maps.ts:148 | Main/direct-import candidate |
| GET | /api/role-maps/interview/active | server/routes/role-maps.ts:163 | Main/direct-import candidate |
| POST | /api/role-maps/interview/start | server/routes/role-maps.ts:193 | Main/direct-import candidate |
| POST | /api/role-maps/interview/:id/message | server/routes/role-maps.ts:294 | Main/direct-import candidate |
| POST | /api/role-maps/interview/:id/abandon | server/routes/role-maps.ts:377 | Main/direct-import candidate |
| POST | /api/role-maps/interview/:id/synthesize | server/routes/role-maps.ts:408 | Main/direct-import candidate |
| PATCH | /api/role-maps/:id | server/routes/role-maps.ts:502 | Main/direct-import candidate |
| DELETE | /api/role-maps/:id | server/routes/role-maps.ts:552 | Main/direct-import candidate |
| POST | /api/role-maps/:id/adopt | server/routes/role-maps.ts:565 | Main/direct-import candidate |
| POST | /api/routines/generate-steps | server/routes/routines-browse.ts:14 | No direct main import found |
| GET | /api/browse/ai-articles | server/routes/routines-browse.ts:111 | No direct main import found |
| GET | /api/browse/for-you | server/routes/routines-browse.ts:259 | No direct main import found |
| GET | /api/meditations | server/routes/spiritual.ts:383 | Main/direct-import candidate |
| GET | /api/meditations/:id | server/routes/spiritual.ts:409 | Main/direct-import candidate |
| GET | /api/meditations/audio/:slug | server/routes/spiritual.ts:429 | Main/direct-import candidate |
| GET | /api/meditation-sessions | server/routes/spiritual.ts:453 | Main/direct-import candidate |
| POST | /api/meditation-sessions | server/routes/spiritual.ts:470 | Main/direct-import candidate |
| PATCH | /api/meditation-sessions/:id | server/routes/spiritual.ts:490 | Main/direct-import candidate |
| GET | /api/prayer-entries | server/routes/spiritual.ts:519 | Main/direct-import candidate |
| POST | /api/prayer-entries | server/routes/spiritual.ts:536 | Main/direct-import candidate |
| DELETE | /api/prayer-entries/:id | server/routes/spiritual.ts:559 | Main/direct-import candidate |
| GET | /api/prayer-entries/collective | server/routes/spiritual.ts:577 | Main/direct-import candidate |
| GET | /api/cosmic/personal | server/routes/spiritual.ts:615 | Main/direct-import candidate |
| GET | /api/cosmic/today | server/routes/spiritual.ts:661 | Main/direct-import candidate |
| GET | /api/cosmic/calendar | server/routes/spiritual.ts:718 | Main/direct-import candidate |
| GET | /api/cosmic/collective | server/routes/spiritual.ts:777 | Main/direct-import candidate |
| GET | /api/spiritual/summary | server/routes/spiritual.ts:823 | Main/direct-import candidate |
| POST | /api/support/detailed-report | server/routes/support-detailed.ts:50 | No direct main import found |
| GET | /api/system-modules | server/routes/system-modules.ts:9 | No direct main import found |
| GET | /api/system-modules/:id | server/routes/system-modules.ts:18 | No direct main import found |
| POST | /api/system-modules | server/routes/system-modules.ts:30 | No direct main import found |
| PATCH | /api/system-modules/:id | server/routes/system-modules.ts:43 | No direct main import found |
| DELETE | /api/system-modules/:id | server/routes/system-modules.ts:60 | No direct main import found |
| GET | /api/schedule-events | server/routes/system-modules.ts:69 | No direct main import found |
| POST | /api/schedule-events | server/routes/system-modules.ts:84 | No direct main import found |
| PATCH | /api/schedule-events/:id | server/routes/system-modules.ts:97 | No direct main import found |
| DELETE | /api/schedule-events/:id | server/routes/system-modules.ts:114 | No direct main import found |
| GET | /api/system-preferences | server/routes/system-modules.ts:123 | No direct main import found |
| POST | /api/system-preferences | server/routes/system-modules.ts:132 | No direct main import found |
| PATCH | /api/system-preferences | server/routes/system-modules.ts:150 | No direct main import found |
| GET | /api/tasks | server/routes/tasks-projects.ts:9 | No direct main import found |
| POST | /api/tasks | server/routes/tasks-projects.ts:18 | No direct main import found |
| PATCH | /api/tasks/:id | server/routes/tasks-projects.ts:31 | No direct main import found |
| DELETE | /api/tasks/:id | server/routes/tasks-projects.ts:63 | No direct main import found |
| GET | /api/projects | server/routes/tasks-projects.ts:76 | No direct main import found |
| GET | /api/projects/:id | server/routes/tasks-projects.ts:85 | No direct main import found |
| POST | /api/projects | server/routes/tasks-projects.ts:97 | No direct main import found |
| PATCH | /api/projects/:id | server/routes/tasks-projects.ts:110 | No direct main import found |
| DELETE | /api/projects/:id | server/routes/tasks-projects.ts:122 | No direct main import found |
| GET | /api/projects/:id/chats | server/routes/tasks-projects.ts:134 | No direct main import found |
| POST | /api/projects/:id/chats | server/routes/tasks-projects.ts:143 | No direct main import found |
| GET | /api/today | server/routes/today.ts:109 | Main/direct-import candidate |
| POST | /api/today/bullet-tap | server/routes/today.ts:135 | Main/direct-import candidate |
| GET | /api/today/bullet-taps/rollup | server/routes/today.ts:186 | Main/direct-import candidate |
| GET | /api/today/preferences | server/routes/today.ts:198 | Main/direct-import candidate |
| PUT | /api/today/preferences | server/routes/today.ts:209 | Main/direct-import candidate |
| POST | /api/today/refresh | server/routes/today.ts:247 | Main/direct-import candidate |
| GET | path | server/routes/together.ts:29 | No direct main import found |
| GET | path + "/export" | server/routes/together.ts:41 | No direct main import found |
| GET | path + "/calendar-outcomes" | server/routes/together.ts:62 | No direct main import found |
| GET | path+"/conversation-readiness" | server/routes/together.ts:78 | No direct main import found |
| POST | path+"/conversation" | server/routes/together.ts:79 | No direct main import found |
| POST | path + "/calendar-outcome" | server/routes/together.ts:103 | No direct main import found |
| PUT | path | server/routes/together.ts:151 | No direct main import found |
| GET | /api/transitions | server/routes/transitions.ts:16 | Main/direct-import candidate |
| PUT | /api/transitions/preferences | server/routes/transitions.ts:21 | Main/direct-import candidate |
| POST | /api/transitions/action | server/routes/transitions.ts:28 | Main/direct-import candidate |
| GET | /api/transitions/reminder-state | server/routes/transitions.ts:41 | Main/direct-import candidate |
| GET | /api/transitions/export | server/routes/transitions.ts:48 | Main/direct-import candidate |
| GET | /api/trigger-events | server/routes/triggers.ts:89 | Main/direct-import candidate |
| GET | /api/trigger-events/standards | server/routes/triggers.ts:103 | Main/direct-import candidate |
| POST | /api/trigger-events | server/routes/triggers.ts:114 | Main/direct-import candidate |
| GET | /api/users/check-username | server/routes/users.ts:11 | No direct main import found |
| POST | /api/users/set-username | server/routes/users.ts:23 | No direct main import found |
| PATCH | /api/users/me | server/routes/users.ts:38 | No direct main import found |
| GET | /api/discover/filter | server/routes/users.ts:53 | No direct main import found |
| GET | /api/integrations/calendar/google/status | server/routes/voice-extras.ts:7 | Main/direct-import candidate |
| POST | /api/integrations/calendar/google/connect | server/routes/voice-extras.ts:15 | Main/direct-import candidate |
| POST | /api/voice/query | server/routes/voice-extras.ts:23 | Main/direct-import candidate |
| POST | /api/voice/response | server/routes/voice-extras.ts:30 | Main/direct-import candidate |
| GET | /api/wearables/yesterday-headline | server/routes/wearables.ts:419 | Main/direct-import candidate |
| GET | /api/wearables/sources | server/routes/wearables.ts:451 | Main/direct-import candidate |
| POST | /api/wearables/connect/:source | server/routes/wearables.ts:488 | Main/direct-import candidate |
| POST | /api/wearables/disconnect/:source | server/routes/wearables.ts:507 | Main/direct-import candidate |
| GET | /api/wearables/data | server/routes/wearables.ts:520 | Main/direct-import candidate |
| POST | /api/wearables/sync/:source | server/routes/wearables.ts:595 | Main/direct-import candidate |
| POST | /api/wearables/apple-health/import | server/routes/wearables.ts:648 | Main/direct-import candidate |
| POST | /api/wearables/screen-time/import | server/routes/wearables.ts:695 | Main/direct-import candidate |
| GET | /api/wearables/:source/auth | server/routes/wearables.ts:725 | Main/direct-import candidate |
| GET | /api/wearables/:source/callback | server/routes/wearables.ts:780 | Main/direct-import candidate |
| GET | /api/wearables/devices | server/routes/wearables.ts:864 | Main/direct-import candidate |
| POST | /api/wearables/devices | server/routes/wearables.ts:875 | Main/direct-import candidate |
| POST | /api/wearables/sync | server/routes/wearables.ts:889 | Main/direct-import candidate |
| GET | /api/wearables/latest-mood | server/routes/wearables.ts:922 | Main/direct-import candidate |
| POST | /api/week-planner/chat | server/routes/week-planner.ts:15 | No direct main import found |
| POST | /api/week-planner/confirm | server/routes/week-planner.ts:148 | No direct main import found |
| GET | /api/weekly-review/:planId | server/routes/weekly-review.ts:16 | No direct main import found |
| POST | /api/weekly-review/:planId | server/routes/weekly-review.ts:88 | No direct main import found |
| GET | /api/dimension-blueprints | server/routes/wellness-tracking.ts:10 | No direct main import found |
| POST | /api/dimension-blueprints | server/routes/wellness-tracking.ts:22 | No direct main import found |
| PATCH | /api/dimension-blueprints/:id | server/routes/wellness-tracking.ts:39 | No direct main import found |
| GET | /api/reset-protocol | server/routes/wellness-tracking.ts:59 | No direct main import found |
| POST | /api/reset-protocol | server/routes/wellness-tracking.ts:70 | No direct main import found |
| PATCH | /api/reset-protocol/:id | server/routes/wellness-tracking.ts:87 | No direct main import found |
| GET | /api/patterns | server/routes/wellness-tracking.ts:107 | No direct main import found |
| POST | /api/patterns | server/routes/wellness-tracking.ts:119 | No direct main import found |
| GET | /api/tracking-logs | server/routes/wellness-tracking.ts:137 | No direct main import found |
| POST | /api/tracking-logs | server/routes/wellness-tracking.ts:150 | No direct main import found |
| GET | /api/meal-logs | server/routes/wellness-tracking.ts:168 | No direct main import found |
| POST | /api/meal-logs | server/routes/wellness-tracking.ts:180 | No direct main import found |
| GET | /api/water-logs | server/routes/wellness-tracking.ts:198 | No direct main import found |
| POST | /api/water-logs | server/routes/wellness-tracking.ts:210 | No direct main import found |
| GET | /api/universal-plans | server/routes/wellness-tracking.ts:228 | No direct main import found |
| POST | /api/universal-plans | server/routes/wellness-tracking.ts:240 | No direct main import found |
| PATCH | /api/universal-plans/:id | server/routes/wellness-tracking.ts:257 | No direct main import found |
| GET | /api/completion-status | server/routes/wellness-tracking.ts:277 | No direct main import found |
| POST | /api/completion-status | server/routes/wellness-tracking.ts:301 | No direct main import found |
| GET | /api/achievements | server/routes/wellness-tracking.ts:329 | No direct main import found |
| POST | /api/achievements | server/routes/wellness-tracking.ts:339 | No direct main import found |
| GET | /api/streaks | server/routes/wellness-tracking.ts:353 | No direct main import found |
| POST | /api/streaks | server/routes/wellness-tracking.ts:367 | No direct main import found |
| PATCH | /api/streaks/:id | server/routes/wellness-tracking.ts:380 | No direct main import found |
| POST | /api/workout/generate | server/routes/workout-suggest.ts:13 | No direct main import found |
| POST | /api/meditation/suggest | server/routes/workout-suggest.ts:26 | No direct main import found |
| POST | /api/learn-mode/question | server/routes/workout-suggest.ts:39 | No direct main import found |
| GET | /api/category-entries | server/routes/workout-suggest.ts:50 | No direct main import found |
| DELETE | /api/category-entries/:id | server/routes/workout-suggest.ts:64 | No direct main import found |

## Repeated literal endpoints — ownership investigation
Identical declarations can be compatibility routes, split modules, intentional shadowing, or real duplicates. This is not authorization to delete or switch route order.
| Method/path | Source locations |
| --- | --- |
| GET /api/auth/google/callback | server/routes.ts:835; server/routes.ts:872 |
| GET /api/auth/google | server/routes.ts:856; server/routes.ts:924 |
| GET /api/auth/facebook | server/routes.ts:946; server/routes.ts:1002 |
| GET /api/auth/facebook/callback | server/routes.ts:961; server/routes.ts:1005 |
| POST /api/auth/register | server/routes.ts:1018; server/routes/auth-extra.ts:19 |
| POST /api/auth/login | server/routes.ts:1173; server/routes/auth-extra.ts:170 |
| POST /api/auth/logout | server/routes.ts:1228; server/routes/auth-extra.ts:216 |
| DELETE /api/auth/delete-account | server/routes.ts:1234; server/routes/auth-extra.ts:222 |
| DELETE /api/user/life-system/reset | server/routes.ts:1268; server/routes/auth-extra.ts:256 |
| GET /api/auth/me | server/routes.ts:1311; server/routes/auth-extra.ts:294 |
| POST /api/feedback | server/routes.ts:1518; server/routes/feedback.ts:13 |
| POST /api/support/report | server/routes.ts:1572; server/routes/feedback.ts:67 |
| GET /api/conversations | server/routes.ts:1618; server/routes/conversations.ts:38 |
| POST /api/conversations | server/routes.ts:1628; server/routes/conversations.ts:48 |
| POST /api/conversations/sync | server/routes.ts:1644; server/routes/conversations.ts:64 |
| GET /api/conversations/:id | server/routes.ts:1690; server/routes/conversations.ts:110 |
| PATCH /api/conversations/:id | server/routes.ts:1703; server/routes/conversations.ts:123 |
| DELETE /api/conversations/:id | server/routes.ts:1724; server/routes/conversations.ts:140 |
| GET /api/sync/sessions | server/routes.ts:1738; server/routes/conversations.ts:154 |
| GET /api/sync/sessions/active | server/routes.ts:1748; server/routes/conversations.ts:164 |
| POST /api/sync/sessions | server/routes.ts:1776; server/routes/conversations.ts:192 |
| GET /api/sync/sessions/:id | server/routes.ts:1798; server/routes/conversations.ts:210 |
| PATCH /api/sync/sessions/:id | server/routes.ts:1812; server/routes/conversations.ts:224 |
| POST /api/sync/items | server/routes.ts:1826; server/routes/conversations.ts:237 |
| PATCH /api/sync/items/:id | server/routes.ts:1856; server/routes/conversations.ts:254 |
| POST /api/sync/items/group/:sessionId/:groupKey/accept | server/routes.ts:1873; server/routes/conversations.ts:270 |
| POST /api/sync/items/group/:sessionId/:groupKey/reject | server/routes.ts:1908; server/routes/conversations.ts:305 |
| POST /api/interactions | server/routes.ts:1922; server/routes/conversations.ts:319 |
| GET /api/patterns | server/routes.ts:1943; server/routes.ts:8510; server/routes/conversations.ts:334; server/routes/wellness-tracking.ts:107 |
| GET /api/ai/status | server/routes.ts:1955; server/routes/checkin-status.ts:12 |
| GET /api/ai/insights | server/routes.ts:1964; server/routes/checkin-status.ts:21 |
| GET /api/weekly-checkin/state | server/routes.ts:1976; server/routes/checkin-status.ts:33 |
| POST /api/weekly-checkin/start | server/routes.ts:2010; server/routes/checkin-status.ts:67 |
| GET /api/weekly-checkin/:weekNumber | server/routes.ts:2030; server/routes/checkin-status.ts:87 |
| POST /api/weekly-checkin/:weekNumber/save | server/routes.ts:2045; server/routes/checkin-status.ts:102 |
| POST /api/auth/forgot-password | server/routes.ts:2077; server/routes/password-reset.ts:14 |
| POST /api/auth/reset-password | server/routes.ts:2120; server/routes/password-reset.ts:48 |
| GET /api/auth/verify-reset-token | server/routes.ts:2169; server/routes/password-reset.ts:83 |
| POST /api/search | server/routes.ts:2189; server/routes/helpers-routes.ts:9 |
| POST /api/ingredient-substitutes | server/routes.ts:2214; server/routes/helpers-routes.ts:36 |
| POST /api/alternatives | server/routes.ts:2233; server/routes/helpers-routes.ts:55 |
| POST /api/ai/cook-session | server/routes.ts:2260; server/routes/helpers-routes.ts:82 |
| POST /api/workout/generate | server/routes.ts:2671; server/routes/workout-suggest.ts:13 |
| POST /api/meditation/suggest | server/routes.ts:2684; server/routes/workout-suggest.ts:26 |
| POST /api/learn-mode/question | server/routes.ts:2697; server/routes/workout-suggest.ts:39 |
| GET /api/category-entries | server/routes.ts:2708; server/routes/workout-suggest.ts:50 |
| DELETE /api/category-entries/:id | server/routes.ts:2722; server/routes/workout-suggest.ts:64 |
| GET /api/dashboard | server/routes.ts:2736; server/routes/dashboard.ts:13 |
| GET /api/proactive/nudges | server/routes.ts:2757; server/routes/dashboard.ts:34 |
| GET /api/proactive/briefing | server/routes.ts:2768; server/routes/dashboard.ts:45 |
| POST /api/ai/chips | server/routes.ts:2780; server/routes/dashboard.ts:57 |
| GET /api/browse/music | server/routes.ts:2812; server/routes/music-explain.ts:11 |
| POST /api/ai/explain | server/routes.ts:2884; server/routes/music-explain.ts:83 |
| POST /api/ai/fix-transcript | server/routes.ts:2917; server/routes/music-explain.ts:117 |
| GET /api/goals | server/routes.ts:3158; server/routes/goals-habits.ts:9 |
| GET /api/goals/progress-data | server/routes.ts:3164; server/routes/goals-habits.ts:15 |
| POST /api/goals | server/routes.ts:3284; server/routes/goals-habits.ts:135 |
| PATCH /api/goals/:id | server/routes.ts:3315; server/routes/goals-habits.ts:166 |
| DELETE /api/goals/:id | server/routes.ts:3335; server/routes/goals-habits.ts:185 |
| GET /api/habits | server/routes.ts:3348; server/routes/goals-habits.ts:198 |
| POST /api/habits | server/routes.ts:3360; server/routes/goals-habits.ts:210 |
| PATCH /api/habits/:id | server/routes.ts:3391; server/routes/goals-habits.ts:241 |
| DELETE /api/habits/:id | server/routes.ts:3426; server/routes/goals-habits.ts:287 |
| POST /api/habits/:id/log | server/routes.ts:3439; server/routes/goals-habits.ts:300 |
| POST /api/habits/:id/toggle | server/routes.ts:3461; server/routes/goals-habits.ts:314 |
| GET /api/mood | server/routes.ts:3494; server/routes/goals-habits.ts:347 |
| GET /api/mood/today | server/routes.ts:3499; server/routes/goals-habits.ts:352 |
| POST /api/mood | server/routes.ts:3504; server/routes/goals-habits.ts:357 |
| GET /api/schedule | server/routes.ts:3731; server/routes/goals-habits.ts:369 |
| POST /api/schedule | server/routes.ts:3736; server/routes/goals-habits.ts:374 |
| PATCH /api/schedule/:id | server/routes.ts:3748; server/routes/goals-habits.ts:386 |
| DELETE /api/schedule/:id | server/routes.ts:3768; server/routes/goals-habits.ts:405 |
| GET /api/checkins | server/routes.ts:3781; server/routes/checkins-blueprint.ts:11 |
| GET /api/progress | server/routes.ts:3787; server/routes/checkins-blueprint.ts:17 |
| GET /api/insight | server/routes.ts:3800; server/routes/checkins-blueprint.ts:30 |
| POST /api/insights/analyze | server/routes.ts:3836; server/routes/checkins-blueprint.ts:66 |
| GET /api/blueprint | server/routes.ts:3871; server/routes/checkins-blueprint.ts:101 |
| PATCH /api/blueprint | server/routes.ts:3902; server/routes/checkins-blueprint.ts:132 |
| POST /api/blueprint/baseline | server/routes.ts:3923; server/routes/checkins-blueprint.ts:146 |
| POST /api/blueprint/signals | server/routes.ts:3955; server/routes/checkins-blueprint.ts:171 |
| GET /api/blueprint/actions | server/routes.ts:3987; server/routes/checkins-blueprint.ts:196 |
| POST /api/blueprint/actions | server/routes.ts:4001; server/routes/checkins-blueprint.ts:210 |
| PATCH /api/blueprint/actions/:id | server/routes.ts:4020; server/routes/checkins-blueprint.ts:229 |
| DELETE /api/blueprint/actions/:id | server/routes.ts:4042; server/routes/checkins-blueprint.ts:247 |
| POST /api/blueprint/support | server/routes.ts:4051; server/routes/checkins-blueprint.ts:256 |
| GET /api/blueprint/reflections | server/routes.ts:4076; server/routes/checkins-blueprint.ts:281 |
| POST /api/blueprint/reflections | server/routes.ts:4090; server/routes/checkins-blueprint.ts:295 |
| PATCH /api/blueprint/reflections/:id | server/routes.ts:4109; server/routes/checkins-blueprint.ts:314 |
| DELETE /api/blueprint/reflections/:id | server/routes.ts:4131; server/routes/checkins-blueprint.ts:332 |
| GET /api/routines | server/routes.ts:4140; server/routes/checkins-blueprint.ts:341 |
| POST /api/routines | server/routes.ts:4149; server/routes/checkins-blueprint.ts:350 |
| PATCH /api/routines/:id | server/routes.ts:4162; server/routes/checkins-blueprint.ts:363 |
| DELETE /api/routines/:id | server/routes.ts:4180; server/routes/checkins-blueprint.ts:377 |
| POST /api/routines/generate-steps | server/routes.ts:4202; server/routes/routines-browse.ts:14 |
| GET /api/browse/ai-articles | server/routes.ts:4296; server/routes/routines-browse.ts:111 |
| GET /api/browse/for-you | server/routes.ts:4444; server/routes/routines-browse.ts:259 |
| GET /api/tasks | server/routes.ts:4624; server/routes/tasks-projects.ts:9 |
| POST /api/tasks | server/routes.ts:4633; server/routes/tasks-projects.ts:18 |
| PATCH /api/tasks/:id | server/routes.ts:4646; server/routes/tasks-projects.ts:31 |
| DELETE /api/tasks/:id | server/routes.ts:4713; server/routes/tasks-projects.ts:63 |
| GET /api/projects | server/routes.ts:4732; server/routes/tasks-projects.ts:76 |
| GET /api/projects/:id | server/routes.ts:4741; server/routes/tasks-projects.ts:85 |
| POST /api/projects | server/routes.ts:4753; server/routes/tasks-projects.ts:97 |
| PATCH /api/projects/:id | server/routes.ts:4766; server/routes/tasks-projects.ts:110 |
| DELETE /api/projects/:id | server/routes.ts:4782; server/routes/tasks-projects.ts:122 |
| GET /api/projects/:id/chats | server/routes.ts:4794; server/routes/tasks-projects.ts:134 |
| POST /api/projects/:id/chats | server/routes.ts:4803; server/routes/tasks-projects.ts:143 |
| GET /api/calendar | server/routes.ts:4819; server/routes/calendar-routes.ts:17 |
| GET /api/calendar/ical-token | server/routes.ts:4840; server/routes/calendar-routes.ts:70 |
| GET /api/ical/:token | server/routes.ts:4847; server/routes/calendar-routes.ts:77 |
| GET /api/calendar/:id | server/routes.ts:4891; server/routes/calendar-routes.ts:121 |
| POST /api/calendar | server/routes.ts:4903; server/routes/calendar-routes.ts:133 |
| PATCH /api/calendar/:id | server/routes.ts:4919; server/routes/calendar-routes.ts:146 |
| DELETE /api/calendar/:id | server/routes.ts:4946; server/routes/calendar-routes.ts:158 |
| GET /api/calendar/:eventId/tasks | server/routes.ts:4965; server/routes/calendar-routes.ts:171 |
| POST /api/calendar/:eventId/tasks | server/routes.ts:4974; server/routes/calendar-routes.ts:180 |
| PATCH /api/calendar/tasks/:taskId | server/routes.ts:5005; server/routes/calendar-routes.ts:195 |
| DELETE /api/calendar/tasks/:taskId | server/routes.ts:5019; server/routes/calendar-routes.ts:205 |
| POST /api/calendar/:eventId/suggest-tasks | server/routes.ts:5029; server/routes/calendar-routes.ts:215 |
| GET /api/profile/lifestyle-preferences | server/routes.ts:5162; server/routes/profile-challenges.ts:10 |
| POST /api/profile/lifestyle-preferences | server/routes.ts:5171; server/routes/profile-challenges.ts:19 |
| GET /api/profile | server/routes.ts:5188; server/routes/profile-challenges.ts:36 |
| POST /api/profile | server/routes.ts:5197; server/routes/profile-challenges.ts:45 |
| PATCH /api/profile | server/routes.ts:5215; server/routes/profile-challenges.ts:63 |
| GET /api/challenges | server/routes.ts:5240; server/routes/profile-challenges.ts:78 |
| GET /api/challenges/:id | server/routes.ts:5249; server/routes/profile-challenges.ts:87 |
| POST /api/challenges | server/routes.ts:5261; server/routes/profile-challenges.ts:99 |
| PATCH /api/challenges/:id | server/routes.ts:5274; server/routes/profile-challenges.ts:112 |
| DELETE /api/challenges/:id | server/routes.ts:5290; server/routes/profile-challenges.ts:124 |
| POST /api/body-scans | server/routes.ts:5305; server/routes/profile-challenges.ts:139 |
| POST /api/body-scan/analyze | server/routes.ts:5317; server/routes/profile-challenges.ts:146 |
| GET /api/my-plan | server/routes.ts:5373; server/routes/content-feed.ts:11 |
| GET /api/wellness-content | server/routes.ts:5432; server/routes/content-feed.ts:70 |
| GET /api/wellness-content/:id | server/routes.ts:5441; server/routes/content-feed.ts:79 |
| GET /api/saved-content | server/routes.ts:5454; server/routes/content-feed.ts:92 |
| POST /api/saved-content | server/routes.ts:5463; server/routes/content-feed.ts:101 |
| PATCH /api/saved-content/:id | server/routes.ts:5479; server/routes/content-feed.ts:117 |
| DELETE /api/saved-content/:id | server/routes.ts:5499; server/routes/content-feed.ts:133 |
| POST /api/feed-interactions | server/routes.ts:5590; server/routes/content-feed.ts:149 |
| GET /api/feed-interactions/not-interested | server/routes.ts:5606; server/routes/content-feed.ts:165 |
| POST /api/feed/add-to-schedule | server/routes.ts:5619; server/routes/content-feed.ts:178 |
| POST /api/explore/youtube | server/routes.ts:5720; server/routes/content-feed.ts:279 |
| POST /api/explore/articles | server/routes.ts:5777; server/routes/content-feed.ts:336 |
| POST /api/explore/exercises | server/routes.ts:5833; server/routes/content-feed.ts:392 |
| GET /api/explore/suggestions | server/routes.ts:5896; server/routes/content-feed.ts:455 |
| GET /api/system-modules | server/routes.ts:6000; server/routes/system-modules.ts:9 |
| GET /api/system-modules/:id | server/routes.ts:6009; server/routes/system-modules.ts:18 |
| POST /api/system-modules | server/routes.ts:6022; server/routes/system-modules.ts:30 |
| PATCH /api/system-modules/:id | server/routes.ts:6035; server/routes/system-modules.ts:43 |
| DELETE /api/system-modules/:id | server/routes.ts:6056; server/routes/system-modules.ts:60 |
| GET /api/schedule-events | server/routes.ts:6070; server/routes/system-modules.ts:69 |
| POST /api/schedule-events | server/routes.ts:6085; server/routes/system-modules.ts:84 |
| PATCH /api/schedule-events/:id | server/routes.ts:6098; server/routes/system-modules.ts:97 |
| DELETE /api/schedule-events/:id | server/routes.ts:6119; server/routes/system-modules.ts:114 |
| GET /api/system-preferences | server/routes.ts:6133; server/routes/system-modules.ts:123 |
| POST /api/system-preferences | server/routes.ts:6142; server/routes/system-modules.ts:132 |
| PATCH /api/system-preferences | server/routes.ts:6160; server/routes/system-modules.ts:150 |
| POST /api/documents/upload | server/routes.ts:6191; server/routes/documents.ts:15 |
| POST /api/documents/:id/analyze | server/routes.ts:6261; server/routes/documents.ts:84 |
| GET /api/documents/:id | server/routes.ts:6355; server/routes/documents.ts:178 |
| PATCH /api/documents/:id/items | server/routes.ts:6373; server/routes/documents.ts:196 |
| POST /api/documents/:id/commit | server/routes.ts:6410; server/routes/documents.ts:219 |
| GET /api/documents | server/routes.ts:6551; server/routes/documents.ts:360 |
| POST /api/import/upload | server/routes.ts:6561; server/routes/import-routes.ts:15 |
| POST /api/import/analyze/:documentId | server/routes.ts:6629; server/routes/import-routes.ts:83 |
| POST /api/import/commit/:documentId | server/routes.ts:6659; server/routes/import-routes.ts:113 |
| POST /api/import/workout/:documentId | server/routes.ts:6735; server/routes/import-routes.ts:189 |
| POST /api/import/calendar/:documentId | server/routes.ts:6791; server/routes/import-routes.ts:245 |
| GET /api/meal-plans | server/routes.ts:6846; server/routes/plans-shopping.ts:8 |
| PATCH /api/meal-plans/:id | server/routes.ts:6856; server/routes/plans-shopping.ts:18 |
| GET /api/meal-plans/:id/meals | server/routes.ts:6887; server/routes/plans-shopping.ts:39 |
| PATCH /api/meals/:id | server/routes.ts:6901; server/routes/plans-shopping.ts:53 |
| GET /api/import/drafts | server/routes.ts:6922; server/routes/plans-shopping.ts:84 |
| GET /api/workout-plans | server/routes.ts:6934; server/routes/plans-shopping.ts:96 |
| GET /api/workout-plans/:id | server/routes.ts:6943; server/routes/plans-shopping.ts:105 |
| POST /api/workout-plans | server/routes.ts:6955; server/routes/plans-shopping.ts:117 |
| PATCH /api/workout-plans/:id | server/routes.ts:6983; server/routes/plans-shopping.ts:134 |
| DELETE /api/workout-plans/:id | server/routes.ts:7007; server/routes/plans-shopping.ts:159 |
| GET /api/workout-plans/:id/exercises | server/routes.ts:7020; server/routes/plans-shopping.ts:172 |
| GET /api/exercises | server/routes.ts:7033; server/routes/plans-shopping.ts:185 |
| PATCH /api/exercises/:id | server/routes.ts:7042; server/routes/plans-shopping.ts:194 |
| GET /api/workout-sessions | server/routes.ts:7064; server/routes/plans-shopping.ts:229 |
| GET /api/workout-sessions/:id | server/routes.ts:7073; server/routes/plans-shopping.ts:238 |
| POST /api/workout-sessions | server/routes.ts:7086; server/routes/plans-shopping.ts:251 |
| PATCH /api/workout-sessions/:id | server/routes.ts:7111; server/routes/plans-shopping.ts:276 |
| DELETE /api/workout-sessions/:id | server/routes.ts:7147; server/routes/plans-shopping.ts:320 |
| PUT /api/workout-sessions/:id/steps/:stepIndex | server/routes.ts:7161; server/routes/plans-shopping.ts:334 |
| GET /api/meal-prep-preferences | server/routes.ts:7197; server/routes/plans-shopping.ts:375 |
| POST /api/meal-prep-preferences | server/routes.ts:7208; server/routes/plans-shopping.ts:386 |
| GET /api/shopping-lists | server/routes.ts:7228; server/routes/plans-shopping.ts:406 |
| GET /api/shopping-lists/:id | server/routes.ts:7239; server/routes/plans-shopping.ts:417 |
| POST /api/shopping-lists | server/routes.ts:7254; server/routes/plans-shopping.ts:432 |
| PATCH /api/shopping-lists/:id | server/routes.ts:7282; server/routes/plans-shopping.ts:460 |
| DELETE /api/shopping-lists/:id | server/routes.ts:7301; server/routes/plans-shopping.ts:475 |
| POST /api/shopping-lists/:id/items | server/routes.ts:7316; server/routes/plans-shopping.ts:490 |
| PATCH /api/shopping-lists/:listId/items/:itemId | server/routes.ts:7358; server/routes/plans-shopping.ts:532 |
| DELETE /api/shopping-lists/:listId/items/:itemId | server/routes.ts:7377; server/routes/plans-shopping.ts:547 |
| POST /api/shopping-lists/generate-from-plan/:planId | server/routes.ts:7392; server/routes/plans-shopping.ts:562 |
| POST /api/life-system/extract | server/routes.ts:7459; server/routes/life-system-extract.ts:12 |
| POST /api/life-system/save-items | server/routes.ts:7548; server/routes/life-system-extract.ts:101 |
| GET /api/astrology/chart | server/routes.ts:7986; server/routes/astrology.ts:12 |
| POST /api/astrology/chart | server/routes.ts:8000; server/routes/astrology.ts:26 |
| POST /api/astrology/calculate | server/routes.ts:8092; server/routes/astrology.ts:118 |
| POST /api/local-resources/search | server/routes.ts:8127; server/routes/local-resources.ts:7 |
| GET /api/dimension-blueprints | server/routes.ts:8405; server/routes/wellness-tracking.ts:10 |
| POST /api/dimension-blueprints | server/routes.ts:8417; server/routes/wellness-tracking.ts:22 |
| PATCH /api/dimension-blueprints/:id | server/routes.ts:8434; server/routes/wellness-tracking.ts:39 |
| GET /api/reset-protocol | server/routes.ts:8458; server/routes/wellness-tracking.ts:59 |
| POST /api/reset-protocol | server/routes.ts:8469; server/routes/wellness-tracking.ts:70 |
| PATCH /api/reset-protocol/:id | server/routes.ts:8486; server/routes/wellness-tracking.ts:87 |
| POST /api/patterns | server/routes.ts:8522; server/routes/wellness-tracking.ts:119 |
| GET /api/tracking-logs | server/routes.ts:8540; server/routes/wellness-tracking.ts:137 |
| POST /api/tracking-logs | server/routes.ts:8553; server/routes/wellness-tracking.ts:150 |
| GET /api/meal-logs | server/routes.ts:8571; server/routes/wellness-tracking.ts:168 |
| POST /api/meal-logs | server/routes.ts:8583; server/routes/wellness-tracking.ts:180 |
| GET /api/water-logs | server/routes.ts:8601; server/routes/wellness-tracking.ts:198 |
| POST /api/water-logs | server/routes.ts:8613; server/routes/wellness-tracking.ts:210 |
| GET /api/universal-plans | server/routes.ts:8631; server/routes/wellness-tracking.ts:228 |
| POST /api/universal-plans | server/routes.ts:8643; server/routes/wellness-tracking.ts:240 |
| PATCH /api/universal-plans/:id | server/routes.ts:8660; server/routes/wellness-tracking.ts:257 |
| GET /api/completion-status | server/routes.ts:8684; server/routes/wellness-tracking.ts:277 |
| POST /api/completion-status | server/routes.ts:8708; server/routes/wellness-tracking.ts:301 |
| GET /api/achievements | server/routes.ts:8736; server/routes/wellness-tracking.ts:329 |
| POST /api/achievements | server/routes.ts:8746; server/routes/wellness-tracking.ts:339 |
| GET /api/streaks | server/routes.ts:8760; server/routes/wellness-tracking.ts:353 |
| POST /api/streaks | server/routes.ts:8774; server/routes/wellness-tracking.ts:367 |
| PATCH /api/streaks/:id | server/routes.ts:8787; server/routes/wellness-tracking.ts:380 |
| PATCH /api/dimension-systems/:id | server/routes.ts:8879; server/routes/dimensions-config.ts:14 |
| PATCH /api/wellness-preferences/:id | server/routes.ts:8942; server/routes/dimensions-config.ts:29 |
| PATCH /api/cosmic/consent | server/routes.ts:8980; server/routes/dimensions-config.ts:51 |
| PATCH /api/user-values-rules/:id | server/routes.ts:9053; server/routes/dimensions-config.ts:84 |
| PATCH /api/feature-settings/:id | server/routes.ts:9104; server/routes/dimensions-config.ts:103 |
| GET /api/household-cleaning-tasks | server/routes.ts:9127; server/routes/household.ts:10 |
| POST /api/household-cleaning-tasks | server/routes.ts:9138; server/routes/household.ts:21 |
| PATCH /api/household-cleaning-tasks/:id | server/routes.ts:9155; server/routes/household.ts:38 |
| DELETE /api/household-cleaning-tasks/:id | server/routes.ts:9177; server/routes/household.ts:53 |
| GET /api/household-laundry-schedule | server/routes.ts:9190; server/routes/household.ts:66 |
| POST /api/household-laundry-schedule | server/routes.ts:9201; server/routes/household.ts:77 |
| PATCH /api/household-laundry-schedule/:id | server/routes.ts:9218; server/routes/household.ts:94 |
| DELETE /api/household-laundry-schedule/:id | server/routes.ts:9240; server/routes/household.ts:109 |
| GET /api/ai-feature-usage | server/routes.ts:9253; server/routes/ai-features.ts:10 |
| POST /api/ai-feature-usage/track | server/routes.ts:9269; server/routes/ai-features.ts:26 |
| GET /api/ai-feature-usage/most-used | server/routes.ts:9284; server/routes/ai-features.ts:41 |
| GET /api/ai-suggestions | server/routes.ts:9303; server/routes/ai-features.ts:60 |
| POST /api/ai-suggestions | server/routes.ts:9315; server/routes/ai-features.ts:72 |
| PATCH /api/ai-suggestions/:id | server/routes.ts:9332; server/routes/ai-features.ts:89 |
| GET /api/insights | server/routes.ts:9370; server/routes/ai-features.ts:123 |
| POST /api/insights | server/routes.ts:9383; server/routes/ai-features.ts:136 |
| POST /api/insights/bulk | server/routes.ts:9399; server/routes/ai-features.ts:152 |
| PATCH /api/insights/:id | server/routes.ts:9421; server/routes/ai-features.ts:174 |
| DELETE /api/insights/:id | server/routes.ts:9447; server/routes/ai-features.ts:193 |
| POST /api/dw/processConversation | server/routes.ts:9481; server/routes/dw-process.ts:15 |
| POST /api/dw/processConversation/preview | server/routes.ts:9545; server/routes/dw-process.ts:79 |
| GET /api/dw/latestInsight | server/routes.ts:9566; server/routes/dw-process.ts:100 |
| GET /api/dw/insights | server/routes.ts:9578; server/routes/dw-process.ts:112 |
| GET /api/dw/latestJournal | server/routes.ts:9591; server/routes/dw-process.ts:125 |
| GET /api/dw/journalEntries | server/routes.ts:9603; server/routes/dw-process.ts:137 |
| GET /api/dw/followups | server/routes.ts:9616; server/routes/dw-process.ts:150 |
| PATCH /api/dw/followups/:id | server/routes.ts:9630; server/routes/dw-process.ts:164 |
| GET /api/elevation/check | server/routes.ts:9776; server/routes/elevation-check.ts:14 |
| POST /api/elevation/check | server/routes.ts:9797; server/routes/elevation-check.ts:35 |
| POST /api/support/detailed-report | server/routes.ts:9896; server/routes/support-detailed.ts:50 |
| POST /api/elevation-plans/preview | server/routes.ts:10035; server/routes/elevation-plans.ts:17 |
| POST /api/elevation-plans/draft | server/routes.ts:10052; server/routes/elevation-plans.ts:34 |
| GET /api/elevation-plans/active | server/routes.ts:10165; server/routes/elevation-plans.ts:147 |
| GET /api/elevation-plans | server/routes.ts:10182; server/routes/elevation-plans.ts:164 |
| GET /api/elevation-plans/:id | server/routes.ts:10195; server/routes/elevation-plans.ts:177 |
| PATCH /api/elevation-plans/:id | server/routes.ts:10212; server/routes/elevation-plans.ts:194 |
| PATCH /api/elevation-plan-actions/:id | server/routes.ts:10288; server/routes/elevation-plans.ts:270 |
| GET /api/weekly-review/:planId | server/routes.ts:10323; server/routes/weekly-review.ts:16 |
| POST /api/weekly-review/:planId | server/routes.ts:10381; server/routes/weekly-review.ts:88 |
| POST /api/elevation-plan-actions/:id/add-to-calendar | server/routes.ts:10436; server/routes/elevation-actions.ts:12 |
| DELETE /api/elevation-plan-actions/:id/remove-from-calendar | server/routes.ts:10488; server/routes/elevation-actions.ts:64 |
| POST /api/elevation-plan-actions/:id/add-to-tasks | server/routes.ts:10510; server/routes/elevation-actions.ts:86 |
| DELETE /api/elevation-plan-actions/:id/remove-from-tasks | server/routes.ts:10552; server/routes/elevation-actions.ts:128 |
| GET /api/reminders | server/routes.ts:10576; server/routes/reminders.ts:10 |
| POST /api/reminders | server/routes.ts:10589; server/routes/reminders.ts:23 |
| PATCH /api/reminders/:id | server/routes.ts:10605; server/routes/reminders.ts:39 |
| POST /api/reminders/cancel-by-source | server/routes.ts:10635; server/routes/reminders.ts:64 |
| GET /api/learning-profile | server/routes.ts:10656; server/routes/learning-profile.ts:12 |
| PATCH /api/learning-profile | server/routes.ts:10682; server/routes/learning-profile.ts:38 |
| POST /api/learning-profile/reset | server/routes.ts:10698; server/routes/learning-profile.ts:54 |
| POST /api/learning-profile/auto-update | server/routes.ts:10711; server/routes/learning-profile.ts:67 |
| POST /api/analytics/events | server/routes.ts:10877; server/routes/analytics-health.ts:24 |
| GET /api/health/ai | server/routes.ts:10923; server/routes/analytics-health.ts:68 |
| GET /api/health/email | server/routes.ts:10934; server/routes/analytics-health.ts:79 |
| GET /api/ocr/status | server/routes.ts:10961; server/routes/analytics-health.ts:106 |
| POST /api/week-planner/chat | server/routes.ts:10988; server/routes/week-planner.ts:15 |
| POST /api/week-planner/confirm | server/routes.ts:11121; server/routes/week-planner.ts:148 |
| GET /api/browse/entertainment | server/routes.ts:11224; server/routes/browse-misc.ts:12 |
| GET /api/browse/activities | server/routes.ts:11299; server/routes/browse-misc.ts:87 |
| GET /api/browse/learning | server/routes.ts:11371; server/routes/browse-misc.ts:159 |
| GET /api/discover/feed | server/routes.ts:11477; server/routes/discover-feed.ts:14 |
| GET /api/notifications | server/routes.ts:11740; server/routes/notifications.ts:9 |
| GET /api/notifications/count | server/routes.ts:11750; server/routes/notifications.ts:19 |
| PUT /api/notifications/:id/read | server/routes.ts:11759; server/routes/notifications.ts:28 |
| PUT /api/notifications/read-all | server/routes.ts:11768; server/routes/notifications.ts:37 |
| DELETE /api/notifications/:id | server/routes.ts:11777; server/routes/notifications.ts:46 |
| POST /api/notifications/dw-daily | server/routes.ts:11787; server/routes/notifications.ts:56 |
| GET /api/users/check-username | server/routes.ts:11831; server/routes/users.ts:11 |
| POST /api/users/set-username | server/routes.ts:11843; server/routes/users.ts:23 |
| PATCH /api/users/me | server/routes.ts:11858; server/routes/users.ts:38 |
| GET /api/discover/filter | server/routes.ts:11880; server/routes/users.ts:53 |
| POST /api/life-system/import/parse | server/routes.ts:11917; server/routes/life-system-import.ts:11 |
| POST /api/life-system/import/apply | server/routes.ts:11936; server/routes/life-system-import.ts:30 |
| POST /api/life-system/import/check-conflicts | server/routes.ts:12478; server/routes/life-system-import.ts:572 |
| POST /api/tts | server/routes.ts:12514; server/routes/media-misc.ts:13 |
| POST /api/transcribe | server/routes.ts:12549; server/routes/media-misc.ts:48 |
| POST /api/assistant/log | server/routes.ts:12574; server/routes/media-misc.ts:106 |
| GET /api/workout-sessions/analytics | server/routes.ts:12592; server/routes/health-metrics.ts:9 |
| POST /api/push/subscribe | server/routes.ts:12645; server/routes/health-metrics.ts:62 |
| DELETE /api/push/subscribe | server/routes.ts:12668; server/routes/health-metrics.ts:83 |
| GET /api/push/vapid-key | server/routes.ts:12715; server/routes/health-metrics.ts:98 |
| GET /api/health-metrics | server/routes.ts:12732; server/routes/health-metrics.ts:104 |
| POST /api/health-metrics | server/routes.ts:12760; server/routes/health-metrics.ts:132 |
| DELETE /api/health-metrics/:id | server/routes.ts:12792; server/routes/health-metrics.ts:164 |

## Direct schema table inventory
| Symbol | Table name | Source |
| --- | --- | --- |
| users | users | shared/schema.ts:22 |
| usageMeters | usage_meters | shared/schema.ts:60 |
| userProfiles | user_profiles | shared/schema.ts:85 |
| onboardingProfiles | onboarding_profiles | shared/schema.ts:116 |
| lifeSystems | life_systems | shared/schema.ts:160 |
| goals | goals | shared/schema.ts:179 |
| habits | habits | shared/schema.ts:200 |
| habitLogs | habit_logs | shared/schema.ts:222 |
| moodLogs | mood_logs | shared/schema.ts:236 |
| checkIns | check_ins | shared/schema.ts:253 |
| scheduleBlocks | schedule_blocks | shared/schema.ts:269 |
| categoryEntries | category_entries | shared/schema.ts:287 |
| chatAttachments | chat_attachments | shared/schema.ts:305 |
| aiLearnings | ai_learnings | shared/schema.ts:321 |
| aiSyncSessions | ai_sync_sessions | shared/schema.ts:337 |
| aiSyncItems | ai_sync_items | shared/schema.ts:359 |
| interactionEvents | interaction_events | shared/schema.ts:385 |
| aiPatternSnapshots | ai_pattern_snapshots | shared/schema.ts:404 |
| wellnessBlueprints | wellness_blueprints | shared/schema.ts:423 |
| baselineProfiles | baseline_profiles | shared/schema.ts:444 |
| stressSignals | stress_signals | shared/schema.ts:460 |
| stabilizingActions | stabilizing_actions | shared/schema.ts:476 |
| supportPreferences | support_preferences | shared/schema.ts:496 |
| recoveryReflections | recovery_reflections | shared/schema.ts:514 |
| projects | projects | shared/schema.ts:535 |
| projectChats | project_chats | shared/schema.ts:560 |
| projectMilestones | project_milestones | shared/schema.ts:568 |
| projectArtifacts | project_artifacts | shared/schema.ts:581 |
| routines | routines | shared/schema.ts:615 |
| routineLogs | routine_logs | shared/schema.ts:638 |
| tasks | tasks | shared/schema.ts:652 |
| calendarEvents | calendar_events | shared/schema.ts:670 |
| calendarEventTasks | calendar_event_tasks | shared/schema.ts:700 |
| wellnessContent | wellness_content | shared/schema.ts:737 |
| savedContent | saved_content | shared/schema.ts:755 |
| feedInteractions | feed_interactions | shared/schema.ts:777 |
| userCurrents | user_currents | shared/schema.ts:799 |
| zoneStates | zone_states | shared/schema.ts:812 |
| feedItems | feed_items | shared/schema.ts:826 |
| userInterests | user_interests | shared/schema.ts:843 |
| challenges | challenges | shared/schema.ts:856 |
| bodyScans | body_scans | shared/schema.ts:878 |
| systemModules | system_modules | shared/schema.ts:897 |
| dailyScheduleEvents | daily_schedule_events | shared/schema.ts:919 |
| userSystemPreferences | user_system_preferences | shared/schema.ts:941 |
| mealPlans | meal_plans | shared/schema.ts:965 |
| meals | meals | shared/schema.ts:985 |
| workoutPlans | workout_plans | shared/schema.ts:1011 |
| exercises | exercises | shared/schema.ts:1032 |
| workoutSessions | workout_sessions | shared/schema.ts:1061 |
| workoutSessionSteps | workout_session_steps | shared/schema.ts:1090 |
| birthCharts | birth_charts | shared/schema.ts:1125 |
| mealPrepPreferences | meal_prep_preferences | shared/schema.ts:1152 |
| shoppingLists | shopping_lists | shared/schema.ts:1172 |
| shoppingListItems | shopping_list_items | shared/schema.ts:1196 |
| importedDocuments | imported_documents | shared/schema.ts:1217 |
| importedDocumentItems | imported_document_items | shared/schema.ts:1245 |
| people | people | shared/schema.ts:1272 |
| peopleInteractions | people_interactions | shared/schema.ts:1291 |
| alivenessMoments | aliveness_moments | shared/schema.ts:1327 |
| relationshipBoundaries | relationship_boundaries | shared/schema.ts:1369 |
| relationshipRepairs | relationship_repairs | shared/schema.ts:1379 |
| relationshipAppreciations | relationship_appreciations | shared/schema.ts:1393 |
| peopleGroups | people_groups | shared/schema.ts:1402 |
| peopleGroupMembers | people_group_members | shared/schema.ts:1412 |
| groupSharedItems | group_shared_items | shared/schema.ts:1422 |
| relationshipInsights | relationship_insights | shared/schema.ts:1433 |
| passwordResetTokens | password_reset_tokens | shared/schema.ts:1856 |
| conversations | conversations | shared/schema.ts:1878 |
| userFeedback | user_feedback | shared/schema.ts:1902 |
| weeklyFeedbackResponses | weekly_feedback_responses | shared/schema.ts:1928 |
| dailyMoodCheckins | daily_mood_checkins | shared/schema.ts:1954 |
| dailyCheckins | daily_checkins | shared/schema.ts:1978 |
| activityCompletions | activity_completions | shared/schema.ts:1989 |
| trackerSettings | tracker_settings | shared/schema.ts:2016 |
| wearableDevices | wearable_devices | shared/schema.ts:2044 |
| wearableData | wearable_data | shared/schema.ts:2069 |
| astrologyPredictions | astrology_predictions | shared/schema.ts:2107 |
| dimensionBlueprints | dimension_blueprints | shared/schema.ts:2146 |
| resetProtocol | reset_protocol | shared/schema.ts:2164 |
| userPatterns | user_patterns | shared/schema.ts:2182 |
| trackingLogs | tracking_logs | shared/schema.ts:2202 |
| mealLogs | meal_logs | shared/schema.ts:2220 |
| waterLogs | water_logs | shared/schema.ts:2244 |
| lifeDimensionAssessments | life_dimension_assessments | shared/schema.ts:2262 |
| dimensionSystems | dimension_systems | shared/schema.ts:2278 |
| wellnessPreferences | wellness_preferences | shared/schema.ts:2306 |
| userValuesRules | user_values_rules | shared/schema.ts:2340 |
| featureSettings | feature_settings | shared/schema.ts:2373 |
| householdCleaningTasks | household_cleaning_tasks | shared/schema.ts:2398 |
| householdLaundrySchedule | household_laundry_schedule | shared/schema.ts:2423 |
| aiFeatureUsage | ai_feature_usage | shared/schema.ts:2447 |
| aiSuggestions | ai_suggestions | shared/schema.ts:2468 |
| universalPlans | universal_plans | shared/schema.ts:2487 |
| completionStatus | completion_status | shared/schema.ts:2513 |
| achievements | achievements | shared/schema.ts:2530 |
| streaks | streaks | shared/schema.ts:2554 |
| taskAccountability | task_accountability | shared/schema.ts:2573 |
| accountabilityStats | accountability_stats | shared/schema.ts:2607 |
| notificationPreferences | notification_preferences | shared/schema.ts:2640 |
| operatingCyclePreferences | operating_cycle_preferences | shared/schema.ts:2689 |
| operatingCycleNoticeLedger | operating_cycle_notice_ledger | shared/schema.ts:2700 |
| vapidKeys | vapid_keys | shared/schema.ts:2736 |
| reminderLedger | reminder_ledger | shared/schema.ts:2750 |
| schedulerLeases | scheduler_leases | shared/schema.ts:2767 |
| monitoringAlerts | monitoring_alerts | shared/schema.ts:2780 |
| conversationInsights | conversation_insights | shared/schema.ts:2788 |
| dwConversationProcessingLog | dw_conversation_processing_log | shared/schema.ts:2829 |
| dwInsights | dw_insights | shared/schema.ts:3023 |
| dwJournalEntries | dw_journal_entries | shared/schema.ts:3055 |
| moodInsights | mood_insights | shared/schema.ts:3075 |
| dailyBriefs | daily_briefs | shared/schema.ts:3151 |
| dailyBriefTaps | daily_brief_taps | shared/schema.ts:3187 |
| dailyBriefPreferences | daily_brief_preferences | shared/schema.ts:3213 |
| dwFollowups | dw_followups | shared/schema.ts:3238 |
| elevationChecks | elevation_checks | shared/schema.ts:3280 |
| elevationPlans | elevation_plans | shared/schema.ts:3318 |
| elevationPlanDays | elevation_plan_days | shared/schema.ts:3354 |
| elevationPlanActions | elevation_plan_actions | shared/schema.ts:3377 |
| reminders | reminders | shared/schema.ts:3424 |
| userLearningProfile | user_learning_profile | shared/schema.ts:3464 |
| weeklyPlanReviews | weekly_plan_reviews | shared/schema.ts:3512 |
| accountabilityPartners | accountability_partners | shared/schema.ts:3564 |
| notifications | notifications | shared/schema.ts:3616 |
| eveningCheckIns | evening_check_ins | shared/schema.ts:3641 |
| pushSubscriptions | push_subscriptions | shared/schema.ts:3661 |
| healthMetrics | health_metrics | shared/schema.ts:3688 |
| lifeSystemPillars | life_system_pillars | shared/schema.ts:3711 |
| lifeSystemProjects | life_system_projects | shared/schema.ts:3739 |
| lifeSystemDocuments | life_system_documents | shared/schema.ts:3770 |
| triggerEvents | trigger_events | shared/schema.ts:3789 |
| dwRolePicks | dw_role_picks | shared/schema.ts:3827 |
| financialAccounts | financial_accounts | shared/schema.ts:3878 |
| transactions | transactions | shared/schema.ts:3903 |
| budgets | budgets | shared/schema.ts:3942 |
| investmentHoldings | investment_holdings | shared/schema.ts:3961 |
| netWorthSnapshots | net_worth_snapshots | shared/schema.ts:3988 |
| plaidItems | plaid_items | shared/schema.ts:4008 |
| savingsGoals | savings_goals | shared/schema.ts:4043 |
| savingsGoalRules | savings_goal_rules | shared/schema.ts:4075 |
| meditationLibrary | meditation_library | shared/schema.ts:4115 |
| meditationSessions | meditation_sessions | shared/schema.ts:4137 |
| prayerEntries | prayer_entries | shared/schema.ts:4157 |
| screenTimeUsage | screen_time_usage | shared/schema.ts:4188 |
| wearableSyncJobs | wearable_sync_jobs | shared/schema.ts:4208 |
| importedConversations | imported_conversations | shared/schema.ts:4232 |
| learningThreads | learning_threads | shared/schema.ts:4467 |
| roleMaps | role_maps | shared/schema.ts:4523 |
| roleMapInterviews | role_map_interviews | shared/schema.ts:4559 |
| communityProfiles | community_profiles | shared/schema.ts:4591 |
| communityBoards | community_boards | shared/schema.ts:4616 |
| communityPosts | community_posts | shared/schema.ts:4631 |
| communityReplies | community_replies | shared/schema.ts:4658 |
| communityReactions | community_reactions | shared/schema.ts:4674 |
| communityReports | community_reports | shared/schema.ts:4693 |
| communityBlocks | community_blocks | shared/schema.ts:4707 |
| groupChallenges | group_challenges | shared/schema.ts:4731 |
| groupChallengeParticipants | group_challenge_participants | shared/schema.ts:4757 |
| groupChallengeCheckins | group_challenge_checkins | shared/schema.ts:4774 |
| growthSnapshots | growth_snapshots | shared/schema.ts:4797 |
| todayCheckins | today_checkins | shared/schema.ts:4840 |
| tourProgress | tour_progress | shared/schema.ts:4868 |
| whatsNewSeen | whats_new_seen | shared/schema.ts:4889 |
| returnEvents | return_events | shared/schema.ts:4916 |
| energyPractices | energy_practices | shared/schema.ts:4931 |
| pillarCheckins | pillar_checkins | shared/schema.ts:4963 |
| transformationJourneys | transformation_journeys | shared/schema.ts:4991 |
| lifeOsProfiles | life_os_profiles | shared/schema.ts:5005 |
| adaptiveTransitionPreferences | adaptive_transition_preferences | shared/schema.ts:5017 |
| adaptiveTransitionRecords | adaptive_transition_records | shared/schema.ts:5023 |
| dwJourneys | dw_journeys | shared/schema.ts:5036 |
| dwExecutionPreferences | dw_execution_preferences | shared/schema.ts:5044 |
| dwExecutionAssignments | dw_execution_assignments | shared/schema.ts:5052 |
| dwExecutionEvents | dw_execution_events | shared/schema.ts:5075 |
| dwKnowledgeCredentials | dw_knowledge_credentials | shared/schema.ts:5086 |
| dwKnowledgeSources | dw_knowledge_sources | shared/schema.ts:5093 |
| dwKnowledgeVersions | dw_knowledge_versions | shared/schema.ts:5113 |
| dwKnowledgeLinks | dw_knowledge_links | shared/schema.ts:5120 |
| dwWorkerChecks | dw_worker_checks | shared/schema.ts:5129 |
| dwRecoveryCycles | dw_recovery_cycles | shared/schema.ts:5139 |
| dwSupportPreferences | dw_support_preferences | shared/schema.ts:5147 |
| togetherSessions | dw_together_sessions | shared/schema.ts:5154 |
| guidedCalendarReports | dw_guided_calendar_reports | shared/schema.ts:5164 |

## Literal feature-flag defaults (not effective runtime values)
| Flag | Literal | Source |
| --- | --- | --- |
| NEW_NAVIGATION | true | client/src/config/featureFlags.ts:578 |
| NEW_ONBOARDING | true | client/src/config/featureFlags.ts:579 |
| AI_PERSONALIZATION | true | client/src/config/featureFlags.ts:580 |
| LIFE_BLUEPRINT | false | client/src/config/featureFlags.ts:581 |
| HOME_CONSOLIDATION | true | client/src/config/featureFlags.ts:582 |
| APP_TOUR | true | client/src/config/featureFlags.ts:583 |
| DW_LEARNS | true | client/src/config/featureFlags.ts:592 |
| COACH_MODES | true | client/src/config/featureFlags.ts:593 |

See [comprehensive product audit](DWAI-comprehensive-product-audit.md) for the independent product comparison, evidence and release decisions.
