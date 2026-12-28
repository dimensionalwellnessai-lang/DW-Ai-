# DWAI static whole-app surface inventory

Generated reproducibly by `node scripts/audit-dwai-inventory.mjs`. This is a source census, not a claim of live functionality, safety, reachability, or unused code. Source line references refer to this revision. No records, credentials, or external services were read. Dynamic paths, indirect imports, conditional flags, nested routes and generated UI need separate runtime evidence.

- 122 declared JSX route entries (122 unique paths); 18 explicit redirect entries.
- 71 route registry entries (71 unique paths).
- 107 page modules (excluding test files).
- 1021 API declaration candidates, including dynamic path expressions and potential legacy modules; 344 repeated literal method/path groups.
- 181 directly declared PostgreSQL tables in shared/schema.ts.

## Client route map
| Path | Surface or redirect | Source |
| --- | --- | --- |
| / | {HomeRedirect} | client/src/App.tsx:364 |
| /chat | Redirect → /talk | client/src/App.tsx:367 |
| /talk | {TalkItOutPage} | client/src/App.tsx:368 |
| /today | Redirect → /command-center | client/src/App.tsx:369 |
| /login | {LoginPage} | client/src/App.tsx:370 |
| /reset-password | {ResetPasswordPage} | client/src/App.tsx:371 |
| /account/delete | {AccountDeletePage} | client/src/App.tsx:372 |
| /welcome | Redirect → /voice-onboarding | client/src/App.tsx:373 |
| /voice-onboarding | {VoiceOnboardingPage} | client/src/App.tsx:374 |
| /welcome-back | {WelcomeBackPage} | client/src/App.tsx:375 |
| /role-map | {RoleMapPage} | client/src/App.tsx:376 |
| /community | {CommunityPage} | client/src/App.tsx:377 |
| /community/b/:slug | {CommunityPage} | client/src/App.tsx:378 |
| /community/p/:id | {CommunityPage} | client/src/App.tsx:379 |
| /my-level | {MyLevelPage} | client/src/App.tsx:380 |
| /group-challenges | {GroupChallengesPage} | client/src/App.tsx:381 |
| /group-challenges/:id | {GroupChallengesPage} | client/src/App.tsx:382 |
| /paywall | {PaywallPage} | client/src/App.tsx:383 |
| /upgrade | {PaywallPage} | client/src/App.tsx:384 |
| /subscription | {SubscriptionPage} | client/src/App.tsx:385 |
| /checkout | {CheckoutPage} | client/src/App.tsx:386 |
| /enhanced-onboarding | Redirect → /voice-onboarding | client/src/App.tsx:388 |
| /onboarding | {LifeSystemOnboardingPage} | client/src/App.tsx:389 |
| /life-system/document | {LifeSystemDocumentPage} | client/src/App.tsx:390 |
| /life-system/pillar/:id | {LifeSystemPillarDetailPage} | client/src/App.tsx:391 |
| /life-system/project/:id | {LifeSystemProjectDetailPage} | client/src/App.tsx:392 |
| /life-system | Redirect → /life-blueprint | client/src/App.tsx:396 |
| /life-dashboard | Redirect → /life-blueprint | client/src/App.tsx:401 |
| /life-dimensions | Redirect → /zones | client/src/App.tsx:402 |
| /switchboard/intake | {SwitchboardIntakePage} | client/src/App.tsx:405 |
| /switchboard | Redirect → /life-blueprint | client/src/App.tsx:406 |
| /switch/:id | {SwitchTrainingPage} | client/src/App.tsx:407 |
| /dimension/:id | {DimensionOverviewPage} | client/src/App.tsx:408 |
| /body | Redirect → /habits | client/src/App.tsx:409 |
| /home | Redirect → /command-center | client/src/App.tsx:410 |
| /my-life | {MyLifePage} | client/src/App.tsx:412 |
| /guidance | {GuidancePage} | client/src/App.tsx:413 |
| /guidance/conversations | {GuidanceConversationsPage} | client/src/App.tsx:414 |
| /tools | {ToolsPage} | client/src/App.tsx:415 |
| /profile | Redirect → /profile/progress | client/src/App.tsx:416 |
| /command-center | {HomeCommandCenter} | client/src/App.tsx:417 |
| /life-system-import | {LifeSystemImportPage} | client/src/App.tsx:418 |
| /life-blueprint/dimensions | {LifeBlueprintV2Page} | client/src/App.tsx:425 |
| /life-blueprint | {LifeSystemPage} | client/src/App.tsx:426 |
| /life-blueprint-v2 | Redirect → /life-blueprint/dimensions | client/src/App.tsx:427 |
| /insights | {InsightsDashboard} | client/src/App.tsx:428 |
| /wellness-preferences | {WellnessPreferencesPage} | client/src/App.tsx:429 |
| /values-rules-profile | {ValuesRulesProfilePage} | client/src/App.tsx:430 |
| /dw-learns | {DwLearnsPage} | client/src/App.tsx:431 |
| /tracking | {TrackingPage} | client/src/App.tsx:432 |
| /goals | {GoalsPage} | client/src/App.tsx:433 |
| /habits | {HabitsPage} | client/src/App.tsx:434 |
| /accountability | {AccountabilityPage} | client/src/App.tsx:435 |
| /accountability/settings | {AccountabilitySettingsPage} | client/src/App.tsx:436 |
| /accountability/accept-invite/:token | {AcceptInvitePage} | client/src/App.tsx:437 |
| /plan | Redirect → /my-plan | client/src/App.tsx:438 |
| /profile/progress | {MyProgressPage} | client/src/App.tsx:439 |
| /admin/analytics | {AdminAnalyticsPage} | client/src/App.tsx:440 |
| /mood-tracker | {MoodTrackerPage} | client/src/App.tsx:441 |
| /voice | {VoiceModePage} | client/src/App.tsx:442 |
| /day/start | {DayStartPage} | client/src/App.tsx:443 |
| /calendar/manage | {CalendarPlansPage} | client/src/App.tsx:446 |
| /calendar/schedule | {CalendarSchedulePage} | client/src/App.tsx:447 |
| /calendar | {CalendarMonthPage} | client/src/App.tsx:449 |
| /daily-schedule | {DailySchedulePage} | client/src/App.tsx:450 |
| /week-schedule | {WeekSchedulePage} | client/src/App.tsx:451 |
| /workout | {WorkoutPage} | client/src/App.tsx:452 |
| /my-plan | {MyPlanPage} | client/src/App.tsx:453 |
| /workout/analytics | {WorkoutAnalyticsPage} | client/src/App.tsx:454 |
| /health-data | {HealthDataPage} | client/src/App.tsx:455 |
| /wearable-manager | {WearableManagerPage} | client/src/App.tsx:456 |
| /recovery | {RecoveryPage} | client/src/App.tsx:457 |
| /spiritual | {SpiritualPage} | client/src/App.tsx:458 |
| /cosmic-insights | {AstrologyPage} | client/src/App.tsx:459 |
| /astrology | Redirect → /cosmic-insights | client/src/App.tsx:460 |
| /cosmic | {CosmicHubPage} | client/src/App.tsx:461 |
| /feed | {FeedPage} | client/src/App.tsx:462 |
| /browse | Redirect → /feed | client/src/App.tsx:463 |
| /energy-transmutation | {EnergyTransmutationPage} | client/src/App.tsx:464 |
| /library | {LibraryPage} | client/src/App.tsx:465 |
| /zones/:zoneId | {ZoneDetailPage} | client/src/App.tsx:467 |
| /zones | {ZonesPage} | client/src/App.tsx:468 |
| /relationships | {RelationshipsPage} | client/src/App.tsx:469 |
| /challenges | {ChallengesPage} | client/src/App.tsx:471 |
| /routines/templates/:templateId | {RoutineTemplateDetailPage} | client/src/App.tsx:473 |
| /routines/:id | {RoutineDetailPage} | client/src/App.tsx:474 |
| /routines | {RoutinesPage} | client/src/App.tsx:475 |
| /meal-prep | {MealPrepPage} | client/src/App.tsx:476 |
| /shopping-list | {ShoppingListPage} | client/src/App.tsx:477 |
| /cook-session | {CookSessionPage} | client/src/App.tsx:478 |
| /finances | {FinancesPage} | client/src/App.tsx:479 |
| /feedback | {FeedbackPage} | client/src/App.tsx:480 |
| /weekly-checkin | {WeeklyCheckinPage} | client/src/App.tsx:481 |
| /journal | {JournalPage} | client/src/App.tsx:482 |
| /action-center | {ActionCenterPage} | client/src/App.tsx:483 |
| /settings | {SettingsPage} | client/src/App.tsx:484 |
| /app-tour | {AppTourPage} | client/src/App.tsx:486 |
| /tours-hub | {ToursHubPage} | client/src/App.tsx:487 |
| /plans | {PlansPage} | client/src/App.tsx:489 |
| /plans/:planId | {PlanDetailPage} | client/src/App.tsx:490 |
| /projects | {ProjectsPage} | client/src/App.tsx:491 |
| /plan-builder | Redirect → /plans | client/src/App.tsx:492 |
| /elevation-plan | {ElevationPlanPage} | client/src/App.tsx:493 |
| /plan-history | Redirect → /elevation-plan?tab=history | client/src/App.tsx:494 |
| /weekly-review | {WeeklyReviewPage} | client/src/App.tsx:495 |
| /schedule-review/:draftId | {ScheduleReviewPage} | client/src/App.tsx:496 |
| /tasks | {TasksPage} | client/src/App.tsx:497 |
| /import | {ImportPage} | client/src/App.tsx:498 |
| /imports/new | {ImportsNewPage} | client/src/App.tsx:499 |
| /imports | {ImportsPage} | client/src/App.tsx:500 |
| /export/:planId | {ExportPage} | client/src/App.tsx:501 |
| /systems | Redirect → /life-blueprint | client/src/App.tsx:505 |
| /systems/training | {TrainingSystemPage} | client/src/App.tsx:506 |
| /systems/wake-up | {WakeUpSystemPage} | client/src/App.tsx:507 |
| /systems/wind-down | {WindDownSystemPage} | client/src/App.tsx:508 |
| /blueprint | {BlueprintPage} | client/src/App.tsx:509 |
| /expand-my-week | {ExpandMyWeekPage} | client/src/App.tsx:510 |
| /dev/routes | {DevRoutesPage} | client/src/App.tsx:512 |
| /shared-attention | {SharedAttentionPage} | client/src/App.tsx:513 |
| /privacy-terms | {PrivacyTermsPage} | client/src/App.tsx:514 |
| /support/report | {SupportReportPage} | client/src/App.tsx:515 |
| /404 | {NotFound404Page} | client/src/App.tsx:516 |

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
Registry-only: /calendar/month
Router-only: /chat, /today, /account/delete, /welcome-back, /community/b/:slug, /community/p/:id, /group-challenges/:id, /paywall, /upgrade, /checkout, /enhanced-onboarding, /onboarding, /life-system/document, /life-system/pillar/:id, /life-system/project/:id, /life-system, /switchboard/intake, /switch/:id, /dimension/:id, /body, /home, /my-life, /guidance, /tools, /profile, /life-system-import, /life-blueprint/dimensions, /life-blueprint-v2, /insights, /wellness-preferences, /goals, /habits, /accountability, /accountability/settings, /accountability/accept-invite/:token, /mood-tracker, /voice, /day/start, /calendar/manage, /my-plan, /workout/analytics, /health-data, /wearable-manager, /astrology, /zones/:zoneId, /zones, /routines/templates/:templateId, /routines/:id, /tours-hub, /projects, /plan-history, /privacy-terms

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
| GET | /api/csrf-token | server/routes.ts:600 | Main/direct-import candidate |
| PATCH | /api/* | server/routes.ts:664 | Main/direct-import candidate |
| GET | /api/auth/google/callback | server/routes.ts:834 | Main/direct-import candidate |
| GET | /api/auth/google | server/routes.ts:855 | Main/direct-import candidate |
| GET | /api/auth/google/callback | server/routes.ts:871 | Main/direct-import candidate |
| GET | /api/auth/google | server/routes.ts:923 | Main/direct-import candidate |
| GET | /api/auth/facebook | server/routes.ts:945 | Main/direct-import candidate |
| GET | /api/auth/facebook/callback | server/routes.ts:960 | Main/direct-import candidate |
| GET | /api/auth/facebook | server/routes.ts:1001 | Main/direct-import candidate |
| GET | /api/auth/facebook/callback | server/routes.ts:1004 | Main/direct-import candidate |
| GET | /api/auth/providers | server/routes.ts:1010 | Main/direct-import candidate |
| POST | /api/auth/register | server/routes.ts:1017 | Main/direct-import candidate |
| POST | /api/auth/login | server/routes.ts:1172 | Main/direct-import candidate |
| POST | /api/auth/logout | server/routes.ts:1227 | Main/direct-import candidate |
| DELETE | /api/auth/delete-account | server/routes.ts:1233 | Main/direct-import candidate |
| DELETE | /api/user/life-system/reset | server/routes.ts:1267 | Main/direct-import candidate |
| GET | /api/auth/me | server/routes.ts:1310 | Main/direct-import candidate |
| PATCH | /api/auth/me | server/routes.ts:1343 | Main/direct-import candidate |
| POST | /api/lifecycle/return-event | server/routes.ts:1394 | Main/direct-import candidate |
| POST | /api/today-checkin | server/routes.ts:1417 | Main/direct-import candidate |
| GET | /api/today-checkin/:dateKey | server/routes.ts:1462 | Main/direct-import candidate |
| POST | /api/tour-progress/:tourId/complete | server/routes.ts:1479 | Main/direct-import candidate |
| GET | /api/tour-progress | server/routes.ts:1506 | Main/direct-import candidate |
| POST | /api/feedback | server/routes.ts:1517 | Main/direct-import candidate |
| POST | /api/support/report | server/routes.ts:1571 | Main/direct-import candidate |
| GET | /api/conversations | server/routes.ts:1617 | Main/direct-import candidate |
| POST | /api/conversations | server/routes.ts:1627 | Main/direct-import candidate |
| POST | /api/conversations/sync | server/routes.ts:1643 | Main/direct-import candidate |
| GET | /api/conversations/:id | server/routes.ts:1689 | Main/direct-import candidate |
| PATCH | /api/conversations/:id | server/routes.ts:1702 | Main/direct-import candidate |
| DELETE | /api/conversations/:id | server/routes.ts:1723 | Main/direct-import candidate |
| GET | /api/sync/sessions | server/routes.ts:1737 | Main/direct-import candidate |
| GET | /api/sync/sessions/active | server/routes.ts:1747 | Main/direct-import candidate |
| POST | /api/sync/sessions | server/routes.ts:1775 | Main/direct-import candidate |
| GET | /api/sync/sessions/:id | server/routes.ts:1797 | Main/direct-import candidate |
| PATCH | /api/sync/sessions/:id | server/routes.ts:1811 | Main/direct-import candidate |
| POST | /api/sync/items | server/routes.ts:1825 | Main/direct-import candidate |
| PATCH | /api/sync/items/:id | server/routes.ts:1855 | Main/direct-import candidate |
| POST | /api/sync/items/group/:sessionId/:groupKey/accept | server/routes.ts:1872 | Main/direct-import candidate |
| POST | /api/sync/items/group/:sessionId/:groupKey/reject | server/routes.ts:1907 | Main/direct-import candidate |
| POST | /api/interactions | server/routes.ts:1921 | Main/direct-import candidate |
| GET | /api/patterns | server/routes.ts:1942 | Main/direct-import candidate |
| GET | /api/ai/status | server/routes.ts:1954 | Main/direct-import candidate |
| GET | /api/ai/insights | server/routes.ts:1963 | Main/direct-import candidate |
| GET | /api/weekly-checkin/state | server/routes.ts:1975 | Main/direct-import candidate |
| POST | /api/weekly-checkin/start | server/routes.ts:2009 | Main/direct-import candidate |
| GET | /api/weekly-checkin/:weekNumber | server/routes.ts:2029 | Main/direct-import candidate |
| POST | /api/weekly-checkin/:weekNumber/save | server/routes.ts:2044 | Main/direct-import candidate |
| POST | /api/auth/forgot-password | server/routes.ts:2076 | Main/direct-import candidate |
| POST | /api/auth/reset-password | server/routes.ts:2119 | Main/direct-import candidate |
| GET | /api/auth/verify-reset-token | server/routes.ts:2168 | Main/direct-import candidate |
| POST | /api/search | server/routes.ts:2188 | Main/direct-import candidate |
| POST | /api/ingredient-substitutes | server/routes.ts:2213 | Main/direct-import candidate |
| POST | /api/alternatives | server/routes.ts:2232 | Main/direct-import candidate |
| POST | /api/ai/cook-session | server/routes.ts:2259 | Main/direct-import candidate |
| POST | /api/chat | server/routes.ts:2320 | Main/direct-import candidate |
| POST | /api/chat/smart | server/routes.ts:2321 | Main/direct-import candidate |
| POST | /api/chat/command | server/routes.ts:2334 | Main/direct-import candidate |
| POST | /api/chat/stream | server/routes.ts:2384 | Main/direct-import candidate |
| POST | /api/workout/generate | server/routes.ts:2676 | Main/direct-import candidate |
| POST | /api/meditation/suggest | server/routes.ts:2689 | Main/direct-import candidate |
| POST | /api/learn-mode/question | server/routes.ts:2702 | Main/direct-import candidate |
| GET | /api/category-entries | server/routes.ts:2713 | Main/direct-import candidate |
| DELETE | /api/category-entries/:id | server/routes.ts:2727 | Main/direct-import candidate |
| GET | /api/dashboard | server/routes.ts:2741 | Main/direct-import candidate |
| GET | /api/proactive/nudges | server/routes.ts:2762 | Main/direct-import candidate |
| GET | /api/proactive/briefing | server/routes.ts:2773 | Main/direct-import candidate |
| POST | /api/ai/chips | server/routes.ts:2785 | Main/direct-import candidate |
| GET | /api/browse/music | server/routes.ts:2817 | Main/direct-import candidate |
| POST | /api/ai/explain | server/routes.ts:2889 | Main/direct-import candidate |
| POST | /api/ai/fix-transcript | server/routes.ts:2922 | Main/direct-import candidate |
| GET | /api/ai/proactive-opener | server/routes.ts:2958 | Main/direct-import candidate |
| GET | /api/summary | server/routes.ts:2988 | Main/direct-import candidate |
| POST | /api/search/unified | server/routes.ts:3053 | Main/direct-import candidate |
| GET | /api/goals | server/routes.ts:3163 | Main/direct-import candidate |
| GET | /api/goals/progress-data | server/routes.ts:3169 | Main/direct-import candidate |
| POST | /api/goals | server/routes.ts:3289 | Main/direct-import candidate |
| PATCH | /api/goals/:id | server/routes.ts:3320 | Main/direct-import candidate |
| DELETE | /api/goals/:id | server/routes.ts:3340 | Main/direct-import candidate |
| GET | /api/habits | server/routes.ts:3353 | Main/direct-import candidate |
| POST | /api/habits | server/routes.ts:3365 | Main/direct-import candidate |
| PATCH | /api/habits/:id | server/routes.ts:3396 | Main/direct-import candidate |
| DELETE | /api/habits/:id | server/routes.ts:3431 | Main/direct-import candidate |
| POST | /api/habits/:id/log | server/routes.ts:3444 | Main/direct-import candidate |
| POST | /api/habits/:id/toggle | server/routes.ts:3466 | Main/direct-import candidate |
| GET | /api/mood | server/routes.ts:3499 | Main/direct-import candidate |
| GET | /api/mood/today | server/routes.ts:3504 | Main/direct-import candidate |
| POST | /api/mood | server/routes.ts:3509 | Main/direct-import candidate |
| GET | /api/mood/timeline | server/routes.ts:3538 | Main/direct-import candidate |
| GET | /api/mood/insights | server/routes.ts:3619 | Main/direct-import candidate |
| POST | /api/mood/insights/refresh | server/routes.ts:3631 | Main/direct-import candidate |
| GET | /api/mood/patterns | server/routes.ts:3645 | Main/direct-import candidate |
| POST | /api/mood/journal | server/routes.ts:3681 | Main/direct-import candidate |
| GET | /api/mood/:id/journal | server/routes.ts:3721 | Main/direct-import candidate |
| GET | /api/schedule | server/routes.ts:3736 | Main/direct-import candidate |
| POST | /api/schedule | server/routes.ts:3741 | Main/direct-import candidate |
| PATCH | /api/schedule/:id | server/routes.ts:3753 | Main/direct-import candidate |
| DELETE | /api/schedule/:id | server/routes.ts:3773 | Main/direct-import candidate |
| GET | /api/checkins | server/routes.ts:3786 | Main/direct-import candidate |
| GET | /api/progress | server/routes.ts:3792 | Main/direct-import candidate |
| GET | /api/insight | server/routes.ts:3805 | Main/direct-import candidate |
| POST | /api/insights/analyze | server/routes.ts:3841 | Main/direct-import candidate |
| GET | /api/blueprint | server/routes.ts:3876 | Main/direct-import candidate |
| PATCH | /api/blueprint | server/routes.ts:3907 | Main/direct-import candidate |
| POST | /api/blueprint/baseline | server/routes.ts:3928 | Main/direct-import candidate |
| POST | /api/blueprint/signals | server/routes.ts:3960 | Main/direct-import candidate |
| GET | /api/blueprint/actions | server/routes.ts:3992 | Main/direct-import candidate |
| POST | /api/blueprint/actions | server/routes.ts:4006 | Main/direct-import candidate |
| PATCH | /api/blueprint/actions/:id | server/routes.ts:4025 | Main/direct-import candidate |
| DELETE | /api/blueprint/actions/:id | server/routes.ts:4047 | Main/direct-import candidate |
| POST | /api/blueprint/support | server/routes.ts:4056 | Main/direct-import candidate |
| GET | /api/blueprint/reflections | server/routes.ts:4081 | Main/direct-import candidate |
| POST | /api/blueprint/reflections | server/routes.ts:4095 | Main/direct-import candidate |
| PATCH | /api/blueprint/reflections/:id | server/routes.ts:4114 | Main/direct-import candidate |
| DELETE | /api/blueprint/reflections/:id | server/routes.ts:4136 | Main/direct-import candidate |
| GET | /api/routines | server/routes.ts:4145 | Main/direct-import candidate |
| POST | /api/routines | server/routes.ts:4154 | Main/direct-import candidate |
| PATCH | /api/routines/:id | server/routes.ts:4167 | Main/direct-import candidate |
| DELETE | /api/routines/:id | server/routes.ts:4185 | Main/direct-import candidate |
| POST | /api/routines/generate-steps | server/routes.ts:4207 | Main/direct-import candidate |
| GET | /api/browse/ai-articles | server/routes.ts:4301 | Main/direct-import candidate |
| GET | /api/browse/for-you | server/routes.ts:4449 | Main/direct-import candidate |
| GET | /api/tasks | server/routes.ts:4629 | Main/direct-import candidate |
| POST | /api/tasks | server/routes.ts:4638 | Main/direct-import candidate |
| PATCH | /api/tasks/:id | server/routes.ts:4651 | Main/direct-import candidate |
| DELETE | /api/tasks/:id | server/routes.ts:4718 | Main/direct-import candidate |
| GET | /api/projects | server/routes.ts:4737 | Main/direct-import candidate |
| GET | /api/projects/:id | server/routes.ts:4746 | Main/direct-import candidate |
| POST | /api/projects | server/routes.ts:4758 | Main/direct-import candidate |
| PATCH | /api/projects/:id | server/routes.ts:4771 | Main/direct-import candidate |
| DELETE | /api/projects/:id | server/routes.ts:4787 | Main/direct-import candidate |
| GET | /api/projects/:id/chats | server/routes.ts:4799 | Main/direct-import candidate |
| POST | /api/projects/:id/chats | server/routes.ts:4808 | Main/direct-import candidate |
| GET | /api/calendar | server/routes.ts:4824 | Main/direct-import candidate |
| GET | /api/calendar/ical-token | server/routes.ts:4845 | Main/direct-import candidate |
| GET | /api/ical/:token | server/routes.ts:4852 | Main/direct-import candidate |
| GET | /api/calendar/:id | server/routes.ts:4896 | Main/direct-import candidate |
| POST | /api/calendar | server/routes.ts:4908 | Main/direct-import candidate |
| PATCH | /api/calendar/:id | server/routes.ts:4921 | Main/direct-import candidate |
| DELETE | /api/calendar/:id | server/routes.ts:4948 | Main/direct-import candidate |
| GET | /api/calendar/:eventId/tasks | server/routes.ts:4967 | Main/direct-import candidate |
| POST | /api/calendar/:eventId/tasks | server/routes.ts:4976 | Main/direct-import candidate |
| PATCH | /api/calendar/tasks/:taskId | server/routes.ts:5003 | Main/direct-import candidate |
| DELETE | /api/calendar/tasks/:taskId | server/routes.ts:5017 | Main/direct-import candidate |
| POST | /api/calendar/:eventId/suggest-tasks | server/routes.ts:5027 | Main/direct-import candidate |
| GET | /api/profile/lifestyle-preferences | server/routes.ts:5160 | Main/direct-import candidate |
| POST | /api/profile/lifestyle-preferences | server/routes.ts:5169 | Main/direct-import candidate |
| GET | /api/profile | server/routes.ts:5186 | Main/direct-import candidate |
| POST | /api/profile | server/routes.ts:5195 | Main/direct-import candidate |
| PATCH | /api/profile | server/routes.ts:5213 | Main/direct-import candidate |
| GET | /api/challenges | server/routes.ts:5238 | Main/direct-import candidate |
| GET | /api/challenges/:id | server/routes.ts:5247 | Main/direct-import candidate |
| POST | /api/challenges | server/routes.ts:5259 | Main/direct-import candidate |
| PATCH | /api/challenges/:id | server/routes.ts:5272 | Main/direct-import candidate |
| DELETE | /api/challenges/:id | server/routes.ts:5288 | Main/direct-import candidate |
| POST | /api/body-scans | server/routes.ts:5303 | Main/direct-import candidate |
| POST | /api/body-scan/analyze | server/routes.ts:5310 | Main/direct-import candidate |
| GET | /api/my-plan | server/routes.ts:5354 | Main/direct-import candidate |
| GET | /api/wellness-content | server/routes.ts:5413 | Main/direct-import candidate |
| GET | /api/wellness-content/:id | server/routes.ts:5422 | Main/direct-import candidate |
| GET | /api/saved-content | server/routes.ts:5435 | Main/direct-import candidate |
| POST | /api/saved-content | server/routes.ts:5444 | Main/direct-import candidate |
| PATCH | /api/saved-content/:id | server/routes.ts:5460 | Main/direct-import candidate |
| DELETE | /api/saved-content/:id | server/routes.ts:5480 | Main/direct-import candidate |
| GET | /api/library | server/routes.ts:5513 | Main/direct-import candidate |
| POST | /api/library | server/routes.ts:5528 | Main/direct-import candidate |
| DELETE | /api/library/:id | server/routes.ts:5560 | Main/direct-import candidate |
| POST | /api/feed-interactions | server/routes.ts:5571 | Main/direct-import candidate |
| GET | /api/feed-interactions/not-interested | server/routes.ts:5587 | Main/direct-import candidate |
| POST | /api/feed/add-to-schedule | server/routes.ts:5600 | Main/direct-import candidate |
| POST | /api/explore/youtube | server/routes.ts:5701 | Main/direct-import candidate |
| POST | /api/explore/articles | server/routes.ts:5758 | Main/direct-import candidate |
| POST | /api/explore/exercises | server/routes.ts:5814 | Main/direct-import candidate |
| GET | /api/explore/suggestions | server/routes.ts:5877 | Main/direct-import candidate |
| GET | /api/system-modules | server/routes.ts:5981 | Main/direct-import candidate |
| GET | /api/system-modules/:id | server/routes.ts:5990 | Main/direct-import candidate |
| POST | /api/system-modules | server/routes.ts:6003 | Main/direct-import candidate |
| PATCH | /api/system-modules/:id | server/routes.ts:6016 | Main/direct-import candidate |
| DELETE | /api/system-modules/:id | server/routes.ts:6037 | Main/direct-import candidate |
| GET | /api/schedule-events | server/routes.ts:6051 | Main/direct-import candidate |
| POST | /api/schedule-events | server/routes.ts:6066 | Main/direct-import candidate |
| PATCH | /api/schedule-events/:id | server/routes.ts:6079 | Main/direct-import candidate |
| DELETE | /api/schedule-events/:id | server/routes.ts:6100 | Main/direct-import candidate |
| GET | /api/system-preferences | server/routes.ts:6114 | Main/direct-import candidate |
| POST | /api/system-preferences | server/routes.ts:6123 | Main/direct-import candidate |
| PATCH | /api/system-preferences | server/routes.ts:6141 | Main/direct-import candidate |
| POST | /api/documents/upload | server/routes.ts:6172 | Main/direct-import candidate |
| POST | /api/documents/:id/analyze | server/routes.ts:6242 | Main/direct-import candidate |
| GET | /api/documents/:id | server/routes.ts:6336 | Main/direct-import candidate |
| PATCH | /api/documents/:id/items | server/routes.ts:6354 | Main/direct-import candidate |
| POST | /api/documents/:id/commit | server/routes.ts:6391 | Main/direct-import candidate |
| GET | /api/documents | server/routes.ts:6532 | Main/direct-import candidate |
| POST | /api/import/upload | server/routes.ts:6542 | Main/direct-import candidate |
| POST | /api/import/analyze/:documentId | server/routes.ts:6610 | Main/direct-import candidate |
| POST | /api/import/commit/:documentId | server/routes.ts:6640 | Main/direct-import candidate |
| POST | /api/import/workout/:documentId | server/routes.ts:6716 | Main/direct-import candidate |
| POST | /api/import/calendar/:documentId | server/routes.ts:6772 | Main/direct-import candidate |
| GET | /api/meal-plans | server/routes.ts:6827 | Main/direct-import candidate |
| PATCH | /api/meal-plans/:id | server/routes.ts:6837 | Main/direct-import candidate |
| GET | /api/meal-plans/:id/meals | server/routes.ts:6868 | Main/direct-import candidate |
| PATCH | /api/meals/:id | server/routes.ts:6882 | Main/direct-import candidate |
| GET | /api/import/drafts | server/routes.ts:6903 | Main/direct-import candidate |
| GET | /api/workout-plans | server/routes.ts:6915 | Main/direct-import candidate |
| GET | /api/workout-plans/:id | server/routes.ts:6924 | Main/direct-import candidate |
| POST | /api/workout-plans | server/routes.ts:6936 | Main/direct-import candidate |
| PATCH | /api/workout-plans/:id | server/routes.ts:6964 | Main/direct-import candidate |
| DELETE | /api/workout-plans/:id | server/routes.ts:6988 | Main/direct-import candidate |
| GET | /api/workout-plans/:id/exercises | server/routes.ts:7001 | Main/direct-import candidate |
| GET | /api/exercises | server/routes.ts:7014 | Main/direct-import candidate |
| PATCH | /api/exercises/:id | server/routes.ts:7023 | Main/direct-import candidate |
| GET | /api/workout-sessions | server/routes.ts:7045 | Main/direct-import candidate |
| GET | /api/workout-sessions/:id | server/routes.ts:7054 | Main/direct-import candidate |
| POST | /api/workout-sessions | server/routes.ts:7067 | Main/direct-import candidate |
| PATCH | /api/workout-sessions/:id | server/routes.ts:7092 | Main/direct-import candidate |
| DELETE | /api/workout-sessions/:id | server/routes.ts:7128 | Main/direct-import candidate |
| PUT | /api/workout-sessions/:id/steps/:stepIndex | server/routes.ts:7142 | Main/direct-import candidate |
| GET | /api/meal-prep-preferences | server/routes.ts:7178 | Main/direct-import candidate |
| POST | /api/meal-prep-preferences | server/routes.ts:7189 | Main/direct-import candidate |
| GET | /api/shopping-lists | server/routes.ts:7209 | Main/direct-import candidate |
| GET | /api/shopping-lists/:id | server/routes.ts:7220 | Main/direct-import candidate |
| POST | /api/shopping-lists | server/routes.ts:7235 | Main/direct-import candidate |
| PATCH | /api/shopping-lists/:id | server/routes.ts:7263 | Main/direct-import candidate |
| DELETE | /api/shopping-lists/:id | server/routes.ts:7282 | Main/direct-import candidate |
| POST | /api/shopping-lists/:id/items | server/routes.ts:7297 | Main/direct-import candidate |
| PATCH | /api/shopping-lists/:listId/items/:itemId | server/routes.ts:7339 | Main/direct-import candidate |
| DELETE | /api/shopping-lists/:listId/items/:itemId | server/routes.ts:7358 | Main/direct-import candidate |
| POST | /api/shopping-lists/generate-from-plan/:planId | server/routes.ts:7373 | Main/direct-import candidate |
| POST | /api/life-system/extract | server/routes.ts:7440 | Main/direct-import candidate |
| POST | /api/life-system/save-items | server/routes.ts:7529 | Main/direct-import candidate |
| GET | /api/astrology/chart | server/routes.ts:7967 | Main/direct-import candidate |
| POST | /api/astrology/chart | server/routes.ts:7981 | Main/direct-import candidate |
| POST | /api/astrology/calculate | server/routes.ts:8073 | Main/direct-import candidate |
| POST | /api/local-resources/search | server/routes.ts:8108 | Main/direct-import candidate |
| GET | /api/auth/role | server/routes.ts:8260 | Main/direct-import candidate |
| GET | /api/admin/scheduler-slots | server/routes.ts:8287 | Main/direct-import candidate |
| GET | /api/admin/monitoring-alerts | server/routes.ts:8328 | Main/direct-import candidate |
| POST | /api/admin/monitoring-alerts/:alertType/snooze | server/routes.ts:8365 | Main/direct-import candidate |
| GET | /api/admin/metrics/summary | server/routes.ts:8402 | Main/direct-import candidate |
| GET | /api/admin/metrics/funnel | server/routes.ts:8441 | Main/direct-import candidate |
| GET | /api/admin/metrics/switches | server/routes.ts:8465 | Main/direct-import candidate |
| GET | /api/admin/metrics/recommendations | server/routes.ts:8505 | Main/direct-import candidate |
| GET | /api/admin/metrics/timeband | server/routes.ts:8532 | Main/direct-import candidate |
| GET | /api/admin/metrics/flags | server/routes.ts:8562 | Main/direct-import candidate |
| GET | /api/admin/metrics/errors | server/routes.ts:8580 | Main/direct-import candidate |
| GET | /api/admin/analytics | server/routes.ts:8599 | Main/direct-import candidate |
| GET | /api/progress/summary | server/routes.ts:8612 | Main/direct-import candidate |
| GET | /api/progress/switches | server/routes.ts:8644 | Main/direct-import candidate |
| GET | /api/progress/patterns | server/routes.ts:8667 | Main/direct-import candidate |
| GET | /api/recommendation/today | server/routes.ts:8699 | Main/direct-import candidate |
| GET | /api/user/progress | server/routes.ts:8722 | Main/direct-import candidate |
| GET | /api/astrology/predictions | server/routes.ts:8738 | Main/direct-import candidate |
| POST | /api/astrology/predictions | server/routes.ts:8752 | Main/direct-import candidate |
| GET | /api/dimension-blueprints | server/routes.ts:8774 | Main/direct-import candidate |
| POST | /api/dimension-blueprints | server/routes.ts:8786 | Main/direct-import candidate |
| PATCH | /api/dimension-blueprints/:id | server/routes.ts:8803 | Main/direct-import candidate |
| GET | /api/reset-protocol | server/routes.ts:8827 | Main/direct-import candidate |
| POST | /api/reset-protocol | server/routes.ts:8838 | Main/direct-import candidate |
| PATCH | /api/reset-protocol/:id | server/routes.ts:8855 | Main/direct-import candidate |
| GET | /api/patterns | server/routes.ts:8879 | Main/direct-import candidate |
| POST | /api/patterns | server/routes.ts:8891 | Main/direct-import candidate |
| GET | /api/tracking-logs | server/routes.ts:8909 | Main/direct-import candidate |
| POST | /api/tracking-logs | server/routes.ts:8922 | Main/direct-import candidate |
| GET | /api/meal-logs | server/routes.ts:8940 | Main/direct-import candidate |
| POST | /api/meal-logs | server/routes.ts:8952 | Main/direct-import candidate |
| GET | /api/water-logs | server/routes.ts:8970 | Main/direct-import candidate |
| POST | /api/water-logs | server/routes.ts:8982 | Main/direct-import candidate |
| GET | /api/universal-plans | server/routes.ts:9000 | Main/direct-import candidate |
| POST | /api/universal-plans | server/routes.ts:9012 | Main/direct-import candidate |
| PATCH | /api/universal-plans/:id | server/routes.ts:9029 | Main/direct-import candidate |
| GET | /api/completion-status | server/routes.ts:9053 | Main/direct-import candidate |
| POST | /api/completion-status | server/routes.ts:9077 | Main/direct-import candidate |
| GET | /api/achievements | server/routes.ts:9105 | Main/direct-import candidate |
| POST | /api/achievements | server/routes.ts:9115 | Main/direct-import candidate |
| GET | /api/streaks | server/routes.ts:9129 | Main/direct-import candidate |
| POST | /api/streaks | server/routes.ts:9143 | Main/direct-import candidate |
| PATCH | /api/streaks/:id | server/routes.ts:9156 | Main/direct-import candidate |
| GET | /api/life-dimension-assessments | server/routes.ts:9190 | Main/direct-import candidate |
| POST | /api/life-dimension-assessments | server/routes.ts:9201 | Main/direct-import candidate |
| GET | /api/dimension-systems | server/routes.ts:9219 | Main/direct-import candidate |
| POST | /api/dimension-systems | server/routes.ts:9231 | Main/direct-import candidate |
| PATCH | /api/dimension-systems/:id | server/routes.ts:9248 | Main/direct-import candidate |
| DELETE | /api/dimension-systems/:id | server/routes.ts:9270 | Main/direct-import candidate |
| GET | /api/wellness-preferences | server/routes.ts:9283 | Main/direct-import candidate |
| POST | /api/wellness-preferences | server/routes.ts:9294 | Main/direct-import candidate |
| PATCH | /api/wellness-preferences/:id | server/routes.ts:9311 | Main/direct-import candidate |
| GET | /api/cosmic/consent | server/routes.ts:9335 | Main/direct-import candidate |
| PATCH | /api/cosmic/consent | server/routes.ts:9349 | Main/direct-import candidate |
| GET | /api/user-values-rules | server/routes.ts:9394 | Main/direct-import candidate |
| POST | /api/user-values-rules | server/routes.ts:9405 | Main/direct-import candidate |
| PATCH | /api/user-values-rules/:id | server/routes.ts:9422 | Main/direct-import candidate |
| GET | /api/feature-settings | server/routes.ts:9445 | Main/direct-import candidate |
| POST | /api/feature-settings | server/routes.ts:9456 | Main/direct-import candidate |
| PATCH | /api/feature-settings/:id | server/routes.ts:9473 | Main/direct-import candidate |
| GET | /api/household-cleaning-tasks | server/routes.ts:9496 | Main/direct-import candidate |
| POST | /api/household-cleaning-tasks | server/routes.ts:9507 | Main/direct-import candidate |
| PATCH | /api/household-cleaning-tasks/:id | server/routes.ts:9524 | Main/direct-import candidate |
| DELETE | /api/household-cleaning-tasks/:id | server/routes.ts:9546 | Main/direct-import candidate |
| GET | /api/household-laundry-schedule | server/routes.ts:9559 | Main/direct-import candidate |
| POST | /api/household-laundry-schedule | server/routes.ts:9570 | Main/direct-import candidate |
| PATCH | /api/household-laundry-schedule/:id | server/routes.ts:9587 | Main/direct-import candidate |
| DELETE | /api/household-laundry-schedule/:id | server/routes.ts:9609 | Main/direct-import candidate |
| GET | /api/ai-feature-usage | server/routes.ts:9622 | Main/direct-import candidate |
| POST | /api/ai-feature-usage/track | server/routes.ts:9638 | Main/direct-import candidate |
| GET | /api/ai-feature-usage/most-used | server/routes.ts:9653 | Main/direct-import candidate |
| GET | /api/ai-suggestions | server/routes.ts:9672 | Main/direct-import candidate |
| POST | /api/ai-suggestions | server/routes.ts:9684 | Main/direct-import candidate |
| PATCH | /api/ai-suggestions/:id | server/routes.ts:9701 | Main/direct-import candidate |
| GET | /api/insights | server/routes.ts:9739 | Main/direct-import candidate |
| POST | /api/insights | server/routes.ts:9752 | Main/direct-import candidate |
| POST | /api/insights/bulk | server/routes.ts:9768 | Main/direct-import candidate |
| PATCH | /api/insights/:id | server/routes.ts:9790 | Main/direct-import candidate |
| DELETE | /api/insights/:id | server/routes.ts:9816 | Main/direct-import candidate |
| POST | /api/dw/processConversation | server/routes.ts:9850 | Main/direct-import candidate |
| POST | /api/dw/processConversation/preview | server/routes.ts:9914 | Main/direct-import candidate |
| GET | /api/dw/latestInsight | server/routes.ts:9935 | Main/direct-import candidate |
| GET | /api/dw/insights | server/routes.ts:9947 | Main/direct-import candidate |
| GET | /api/dw/latestJournal | server/routes.ts:9960 | Main/direct-import candidate |
| GET | /api/dw/journalEntries | server/routes.ts:9972 | Main/direct-import candidate |
| GET | /api/dw/followups | server/routes.ts:9985 | Main/direct-import candidate |
| PATCH | /api/dw/followups/:id | server/routes.ts:9999 | Main/direct-import candidate |
| GET | /api/elevation/check | server/routes.ts:10145 | Main/direct-import candidate |
| POST | /api/elevation/check | server/routes.ts:10166 | Main/direct-import candidate |
| POST | /api/support/detailed-report | server/routes.ts:10265 | Main/direct-import candidate |
| POST | /api/elevation-plans/preview | server/routes.ts:10404 | Main/direct-import candidate |
| POST | /api/elevation-plans/draft | server/routes.ts:10421 | Main/direct-import candidate |
| GET | /api/elevation-plans/active | server/routes.ts:10534 | Main/direct-import candidate |
| GET | /api/elevation-plans | server/routes.ts:10551 | Main/direct-import candidate |
| GET | /api/elevation-plans/:id | server/routes.ts:10564 | Main/direct-import candidate |
| PATCH | /api/elevation-plans/:id | server/routes.ts:10581 | Main/direct-import candidate |
| PATCH | /api/elevation-plan-actions/:id | server/routes.ts:10657 | Main/direct-import candidate |
| GET | /api/weekly-review/:planId | server/routes.ts:10692 | Main/direct-import candidate |
| POST | /api/weekly-review/:planId | server/routes.ts:10750 | Main/direct-import candidate |
| POST | /api/elevation-plan-actions/:id/add-to-calendar | server/routes.ts:10805 | Main/direct-import candidate |
| DELETE | /api/elevation-plan-actions/:id/remove-from-calendar | server/routes.ts:10857 | Main/direct-import candidate |
| POST | /api/elevation-plan-actions/:id/add-to-tasks | server/routes.ts:10879 | Main/direct-import candidate |
| DELETE | /api/elevation-plan-actions/:id/remove-from-tasks | server/routes.ts:10921 | Main/direct-import candidate |
| GET | /api/reminders | server/routes.ts:10945 | Main/direct-import candidate |
| POST | /api/reminders | server/routes.ts:10958 | Main/direct-import candidate |
| PATCH | /api/reminders/:id | server/routes.ts:10974 | Main/direct-import candidate |
| POST | /api/reminders/cancel-by-source | server/routes.ts:11004 | Main/direct-import candidate |
| GET | /api/learning-profile | server/routes.ts:11025 | Main/direct-import candidate |
| PATCH | /api/learning-profile | server/routes.ts:11051 | Main/direct-import candidate |
| POST | /api/learning-profile/reset | server/routes.ts:11067 | Main/direct-import candidate |
| POST | /api/learning-profile/auto-update | server/routes.ts:11080 | Main/direct-import candidate |
| POST | /api/analytics/events | server/routes.ts:11246 | Main/direct-import candidate |
| GET | /api/health/ai | server/routes.ts:11292 | Main/direct-import candidate |
| GET | /api/health/email | server/routes.ts:11303 | Main/direct-import candidate |
| GET | /api/ocr/status | server/routes.ts:11330 | Main/direct-import candidate |
| POST | /api/week-planner/chat | server/routes.ts:11357 | Main/direct-import candidate |
| POST | /api/week-planner/confirm | server/routes.ts:11490 | Main/direct-import candidate |
| GET | /api/browse/entertainment | server/routes.ts:11593 | Main/direct-import candidate |
| GET | /api/browse/activities | server/routes.ts:11668 | Main/direct-import candidate |
| GET | /api/browse/learning | server/routes.ts:11740 | Main/direct-import candidate |
| GET | /api/discover/feed | server/routes.ts:11846 | Main/direct-import candidate |
| GET | /api/notifications | server/routes.ts:12109 | Main/direct-import candidate |
| GET | /api/notifications/count | server/routes.ts:12119 | Main/direct-import candidate |
| PUT | /api/notifications/:id/read | server/routes.ts:12128 | Main/direct-import candidate |
| PUT | /api/notifications/read-all | server/routes.ts:12137 | Main/direct-import candidate |
| DELETE | /api/notifications/:id | server/routes.ts:12146 | Main/direct-import candidate |
| POST | /api/notifications/dw-daily | server/routes.ts:12156 | Main/direct-import candidate |
| GET | /api/users/check-username | server/routes.ts:12200 | Main/direct-import candidate |
| POST | /api/users/set-username | server/routes.ts:12212 | Main/direct-import candidate |
| PATCH | /api/users/me | server/routes.ts:12227 | Main/direct-import candidate |
| GET | /api/discover/filter | server/routes.ts:12249 | Main/direct-import candidate |
| POST | /api/life-system/import/parse | server/routes.ts:12286 | Main/direct-import candidate |
| POST | /api/life-system/import/apply | server/routes.ts:12305 | Main/direct-import candidate |
| POST | /api/life-system/import/check-conflicts | server/routes.ts:12847 | Main/direct-import candidate |
| POST | /api/tts | server/routes.ts:12883 | Main/direct-import candidate |
| POST | /api/transcribe | server/routes.ts:12918 | Main/direct-import candidate |
| POST | /api/assistant/log | server/routes.ts:12943 | Main/direct-import candidate |
| GET | /api/workout-sessions/analytics | server/routes.ts:12961 | Main/direct-import candidate |
| POST | /api/push/subscribe | server/routes.ts:13014 | Main/direct-import candidate |
| DELETE | /api/push/subscribe | server/routes.ts:13037 | Main/direct-import candidate |
| POST | /api/push/test | server/routes.ts:13054 | Main/direct-import candidate |
| GET | /api/push/vapid-key | server/routes.ts:13084 | Main/direct-import candidate |
| GET | /api/health-metrics | server/routes.ts:13101 | Main/direct-import candidate |
| POST | /api/health-metrics | server/routes.ts:13129 | Main/direct-import candidate |
| DELETE | /api/health-metrics/:id | server/routes.ts:13161 | Main/direct-import candidate |
| POST | /api/accountability/commit | server/routes/accountability-routes.ts:16 | Main/direct-import candidate |
| POST | /api/accountability/complete | server/routes/accountability-routes.ts:56 | Main/direct-import candidate |
| GET | /api/accountability/stats | server/routes/accountability-routes.ts:92 | Main/direct-import candidate |
| GET | /api/accountability/records | server/routes/accountability-routes.ts:102 | Main/direct-import candidate |
| GET | /api/accountability/today | server/routes/accountability-routes.ts:122 | Main/direct-import candidate |
| GET | /api/accountability/synopsis | server/routes/accountability-routes.ts:132 | Main/direct-import candidate |
| GET | /api/accountability/preferences | server/routes/accountability-routes.ts:142 | Main/direct-import candidate |
| PUT | /api/accountability/preferences | server/routes/accountability-routes.ts:152 | Main/direct-import candidate |
| POST | /api/accountability/partner/invite | server/routes/accountability-routes.ts:178 | Main/direct-import candidate |
| GET | /api/accountability/partner | server/routes/accountability-routes.ts:224 | Main/direct-import candidate |
| GET | /api/accountability/partner/invite/:token | server/routes/accountability-routes.ts:238 | Main/direct-import candidate |
| POST | /api/accountability/partner/accept/:token | server/routes/accountability-routes.ts:263 | Main/direct-import candidate |
| POST | /api/accountability/partner/decline/:token | server/routes/accountability-routes.ts:282 | Main/direct-import candidate |
| DELETE | /api/accountability/partner | server/routes/accountability-routes.ts:301 | Main/direct-import candidate |
| DELETE | /api/accountability/partner/invite/:inviteId | server/routes/accountability-routes.ts:316 | Main/direct-import candidate |
| POST | /api/accountability/reminders/skip | server/routes/accountability-routes.ts:332 | Main/direct-import candidate |
| POST | /api/accountability/reminders/skip-batch | server/routes/accountability-routes.ts:355 | Main/direct-import candidate |
| POST | /api/accountability/reminders/restore | server/routes/accountability-routes.ts:393 | Main/direct-import candidate |
| POST | /api/accountability/reminders/restore-batch | server/routes/accountability-routes.ts:419 | Main/direct-import candidate |
| GET | /api/accountability/check-in-status | server/routes/accountability-routes.ts:456 | Main/direct-import candidate |
| POST | /api/accountability/evening-check-in | server/routes/accountability-routes.ts:601 | Main/direct-import candidate |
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
| GET | /api/dashboard | server/routes/dashboard.ts:13 | No direct main import found |
| GET | /api/proactive/nudges | server/routes/dashboard.ts:34 | No direct main import found |
| GET | /api/proactive/briefing | server/routes/dashboard.ts:45 | No direct main import found |
| POST | /api/ai/chips | server/routes/dashboard.ts:57 | No direct main import found |
| GET | /api/life-dimension-assessments | server/routes/dimensions-config.ts:13 | Main/direct-import candidate |
| POST | /api/life-dimension-assessments | server/routes/dimensions-config.ts:24 | Main/direct-import candidate |
| GET | /api/dimension-systems | server/routes/dimensions-config.ts:42 | Main/direct-import candidate |
| POST | /api/dimension-systems | server/routes/dimensions-config.ts:54 | Main/direct-import candidate |
| PATCH | /api/dimension-systems/:id | server/routes/dimensions-config.ts:71 | Main/direct-import candidate |
| DELETE | /api/dimension-systems/:id | server/routes/dimensions-config.ts:86 | Main/direct-import candidate |
| GET | /api/wellness-preferences | server/routes/dimensions-config.ts:99 | Main/direct-import candidate |
| POST | /api/wellness-preferences | server/routes/dimensions-config.ts:110 | Main/direct-import candidate |
| PATCH | /api/wellness-preferences/:id | server/routes/dimensions-config.ts:127 | Main/direct-import candidate |
| GET | /api/cosmic/consent | server/routes/dimensions-config.ts:151 | Main/direct-import candidate |
| PATCH | /api/cosmic/consent | server/routes/dimensions-config.ts:165 | Main/direct-import candidate |
| GET | /api/user-values-rules | server/routes/dimensions-config.ts:199 | Main/direct-import candidate |
| POST | /api/user-values-rules | server/routes/dimensions-config.ts:210 | Main/direct-import candidate |
| PATCH | /api/user-values-rules/:id | server/routes/dimensions-config.ts:227 | Main/direct-import candidate |
| GET | /api/feature-settings | server/routes/dimensions-config.ts:247 | Main/direct-import candidate |
| POST | /api/feature-settings | server/routes/dimensions-config.ts:258 | Main/direct-import candidate |
| PATCH | /api/feature-settings/:id | server/routes/dimensions-config.ts:275 | Main/direct-import candidate |
| GET | /api/pillar-checkins | server/routes/dimensions-config.ts:291 | Main/direct-import candidate |
| GET | /api/pillar-checkins/latest | server/routes/dimensions-config.ts:305 | Main/direct-import candidate |
| POST | /api/pillar-checkins | server/routes/dimensions-config.ts:316 | Main/direct-import candidate |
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
| GET | /api/transformation | server/routes/experience-state.ts:26 | Main/direct-import candidate |
| GET | /api/feed | server/routes/experience-state.ts:35 | Main/direct-import candidate |
| GET | /api/feed/interactions | server/routes/experience-state.ts:205 | Main/direct-import candidate |
| POST | /api/feed/interactions | server/routes/experience-state.ts:218 | Main/direct-import candidate |
| PATCH | /api/reminders/:id/response-state | server/routes/experience-state.ts:253 | Main/direct-import candidate |
| GET | /api/tours/:tourId/progress | server/routes/experience-state.ts:309 | Main/direct-import candidate |
| PUT | /api/tours/:tourId/progress | server/routes/experience-state.ts:319 | Main/direct-import candidate |
| GET | /api/whats-new/state | server/routes/experience-state.ts:343 | Main/direct-import candidate |
| POST | /api/whats-new/state | server/routes/experience-state.ts:358 | Main/direct-import candidate |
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
| GET | /api/operating-cycle/proactive | server/routes/operating-cycle.ts:34 | No direct main import found |
| PUT | /api/operating-cycle/proactive | server/routes/operating-cycle.ts:39 | No direct main import found |
| GET | /api/operating-cycle | server/routes/operating-cycle.ts:49 | No direct main import found |
| GET | /api/operating-cycle/agenda | server/routes/operating-cycle.ts:64 | No direct main import found |
| POST | /api/operating-cycle/actions | server/routes/operating-cycle.ts:77 | No direct main import found |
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
| GET | /api/meditations | server/routes/spiritual.ts:384 | Main/direct-import candidate |
| GET | /api/meditations/:id | server/routes/spiritual.ts:410 | Main/direct-import candidate |
| GET | /api/meditations/audio/:slug | server/routes/spiritual.ts:430 | Main/direct-import candidate |
| GET | /api/meditation-sessions | server/routes/spiritual.ts:454 | Main/direct-import candidate |
| POST | /api/meditation-sessions | server/routes/spiritual.ts:471 | Main/direct-import candidate |
| PATCH | /api/meditation-sessions/:id | server/routes/spiritual.ts:491 | Main/direct-import candidate |
| GET | /api/prayer-entries | server/routes/spiritual.ts:520 | Main/direct-import candidate |
| POST | /api/prayer-entries | server/routes/spiritual.ts:537 | Main/direct-import candidate |
| DELETE | /api/prayer-entries/:id | server/routes/spiritual.ts:560 | Main/direct-import candidate |
| GET | /api/prayer-entries/collective | server/routes/spiritual.ts:578 | Main/direct-import candidate |
| GET | /api/cosmic/personal | server/routes/spiritual.ts:616 | Main/direct-import candidate |
| GET | /api/cosmic/today | server/routes/spiritual.ts:661 | Main/direct-import candidate |
| GET | /api/cosmic/calendar | server/routes/spiritual.ts:717 | Main/direct-import candidate |
| GET | /api/cosmic/collective | server/routes/spiritual.ts:776 | Main/direct-import candidate |
| GET | /api/spiritual/summary | server/routes/spiritual.ts:822 | Main/direct-import candidate |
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
| GET | path | server/routes/together.ts:11 | No direct main import found |
| GET | path+"/conversation-readiness" | server/routes/together.ts:23 | No direct main import found |
| POST | path+"/conversation" | server/routes/together.ts:24 | No direct main import found |
| PUT | path | server/routes/together.ts:48 | No direct main import found |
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
| GET | /api/wearables/yesterday-headline | server/routes/wearables.ts:407 | Main/direct-import candidate |
| GET | /api/wearables/sources | server/routes/wearables.ts:439 | Main/direct-import candidate |
| POST | /api/wearables/connect/:source | server/routes/wearables.ts:476 | Main/direct-import candidate |
| POST | /api/wearables/disconnect/:source | server/routes/wearables.ts:495 | Main/direct-import candidate |
| GET | /api/wearables/data | server/routes/wearables.ts:508 | Main/direct-import candidate |
| POST | /api/wearables/sync/:source | server/routes/wearables.ts:578 | Main/direct-import candidate |
| POST | /api/wearables/apple-health/import | server/routes/wearables.ts:631 | Main/direct-import candidate |
| POST | /api/wearables/screen-time/import | server/routes/wearables.ts:678 | Main/direct-import candidate |
| GET | /api/wearables/:source/auth | server/routes/wearables.ts:708 | Main/direct-import candidate |
| GET | /api/wearables/:source/callback | server/routes/wearables.ts:763 | Main/direct-import candidate |
| GET | /api/wearables/devices | server/routes/wearables.ts:847 | Main/direct-import candidate |
| POST | /api/wearables/devices | server/routes/wearables.ts:858 | Main/direct-import candidate |
| POST | /api/wearables/sync | server/routes/wearables.ts:875 | Main/direct-import candidate |
| GET | /api/wearables/latest-mood | server/routes/wearables.ts:916 | Main/direct-import candidate |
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
| GET /api/auth/google/callback | server/routes.ts:834; server/routes.ts:871 |
| GET /api/auth/google | server/routes.ts:855; server/routes.ts:923 |
| GET /api/auth/facebook | server/routes.ts:945; server/routes.ts:1001 |
| GET /api/auth/facebook/callback | server/routes.ts:960; server/routes.ts:1004 |
| POST /api/auth/register | server/routes.ts:1017; server/routes/auth-extra.ts:19 |
| POST /api/auth/login | server/routes.ts:1172; server/routes/auth-extra.ts:170 |
| POST /api/auth/logout | server/routes.ts:1227; server/routes/auth-extra.ts:216 |
| DELETE /api/auth/delete-account | server/routes.ts:1233; server/routes/auth-extra.ts:222 |
| DELETE /api/user/life-system/reset | server/routes.ts:1267; server/routes/auth-extra.ts:256 |
| GET /api/auth/me | server/routes.ts:1310; server/routes/auth-extra.ts:294 |
| POST /api/feedback | server/routes.ts:1517; server/routes/feedback.ts:13 |
| POST /api/support/report | server/routes.ts:1571; server/routes/feedback.ts:67 |
| GET /api/conversations | server/routes.ts:1617; server/routes/conversations.ts:38 |
| POST /api/conversations | server/routes.ts:1627; server/routes/conversations.ts:48 |
| POST /api/conversations/sync | server/routes.ts:1643; server/routes/conversations.ts:64 |
| GET /api/conversations/:id | server/routes.ts:1689; server/routes/conversations.ts:110 |
| PATCH /api/conversations/:id | server/routes.ts:1702; server/routes/conversations.ts:123 |
| DELETE /api/conversations/:id | server/routes.ts:1723; server/routes/conversations.ts:140 |
| GET /api/sync/sessions | server/routes.ts:1737; server/routes/conversations.ts:154 |
| GET /api/sync/sessions/active | server/routes.ts:1747; server/routes/conversations.ts:164 |
| POST /api/sync/sessions | server/routes.ts:1775; server/routes/conversations.ts:192 |
| GET /api/sync/sessions/:id | server/routes.ts:1797; server/routes/conversations.ts:210 |
| PATCH /api/sync/sessions/:id | server/routes.ts:1811; server/routes/conversations.ts:224 |
| POST /api/sync/items | server/routes.ts:1825; server/routes/conversations.ts:237 |
| PATCH /api/sync/items/:id | server/routes.ts:1855; server/routes/conversations.ts:254 |
| POST /api/sync/items/group/:sessionId/:groupKey/accept | server/routes.ts:1872; server/routes/conversations.ts:270 |
| POST /api/sync/items/group/:sessionId/:groupKey/reject | server/routes.ts:1907; server/routes/conversations.ts:305 |
| POST /api/interactions | server/routes.ts:1921; server/routes/conversations.ts:319 |
| GET /api/patterns | server/routes.ts:1942; server/routes.ts:8879; server/routes/conversations.ts:334; server/routes/wellness-tracking.ts:107 |
| GET /api/ai/status | server/routes.ts:1954; server/routes/checkin-status.ts:12 |
| GET /api/ai/insights | server/routes.ts:1963; server/routes/checkin-status.ts:21 |
| GET /api/weekly-checkin/state | server/routes.ts:1975; server/routes/checkin-status.ts:33 |
| POST /api/weekly-checkin/start | server/routes.ts:2009; server/routes/checkin-status.ts:67 |
| GET /api/weekly-checkin/:weekNumber | server/routes.ts:2029; server/routes/checkin-status.ts:87 |
| POST /api/weekly-checkin/:weekNumber/save | server/routes.ts:2044; server/routes/checkin-status.ts:102 |
| POST /api/auth/forgot-password | server/routes.ts:2076; server/routes/password-reset.ts:14 |
| POST /api/auth/reset-password | server/routes.ts:2119; server/routes/password-reset.ts:48 |
| GET /api/auth/verify-reset-token | server/routes.ts:2168; server/routes/password-reset.ts:83 |
| POST /api/search | server/routes.ts:2188; server/routes/helpers-routes.ts:9 |
| POST /api/ingredient-substitutes | server/routes.ts:2213; server/routes/helpers-routes.ts:36 |
| POST /api/alternatives | server/routes.ts:2232; server/routes/helpers-routes.ts:55 |
| POST /api/ai/cook-session | server/routes.ts:2259; server/routes/helpers-routes.ts:82 |
| POST /api/workout/generate | server/routes.ts:2676; server/routes/workout-suggest.ts:13 |
| POST /api/meditation/suggest | server/routes.ts:2689; server/routes/workout-suggest.ts:26 |
| POST /api/learn-mode/question | server/routes.ts:2702; server/routes/workout-suggest.ts:39 |
| GET /api/category-entries | server/routes.ts:2713; server/routes/workout-suggest.ts:50 |
| DELETE /api/category-entries/:id | server/routes.ts:2727; server/routes/workout-suggest.ts:64 |
| GET /api/dashboard | server/routes.ts:2741; server/routes/dashboard.ts:13 |
| GET /api/proactive/nudges | server/routes.ts:2762; server/routes/dashboard.ts:34 |
| GET /api/proactive/briefing | server/routes.ts:2773; server/routes/dashboard.ts:45 |
| POST /api/ai/chips | server/routes.ts:2785; server/routes/dashboard.ts:57 |
| GET /api/browse/music | server/routes.ts:2817; server/routes/music-explain.ts:11 |
| POST /api/ai/explain | server/routes.ts:2889; server/routes/music-explain.ts:83 |
| POST /api/ai/fix-transcript | server/routes.ts:2922; server/routes/music-explain.ts:117 |
| GET /api/goals | server/routes.ts:3163; server/routes/goals-habits.ts:9 |
| GET /api/goals/progress-data | server/routes.ts:3169; server/routes/goals-habits.ts:15 |
| POST /api/goals | server/routes.ts:3289; server/routes/goals-habits.ts:135 |
| PATCH /api/goals/:id | server/routes.ts:3320; server/routes/goals-habits.ts:166 |
| DELETE /api/goals/:id | server/routes.ts:3340; server/routes/goals-habits.ts:185 |
| GET /api/habits | server/routes.ts:3353; server/routes/goals-habits.ts:198 |
| POST /api/habits | server/routes.ts:3365; server/routes/goals-habits.ts:210 |
| PATCH /api/habits/:id | server/routes.ts:3396; server/routes/goals-habits.ts:241 |
| DELETE /api/habits/:id | server/routes.ts:3431; server/routes/goals-habits.ts:287 |
| POST /api/habits/:id/log | server/routes.ts:3444; server/routes/goals-habits.ts:300 |
| POST /api/habits/:id/toggle | server/routes.ts:3466; server/routes/goals-habits.ts:314 |
| GET /api/mood | server/routes.ts:3499; server/routes/goals-habits.ts:347 |
| GET /api/mood/today | server/routes.ts:3504; server/routes/goals-habits.ts:352 |
| POST /api/mood | server/routes.ts:3509; server/routes/goals-habits.ts:357 |
| GET /api/schedule | server/routes.ts:3736; server/routes/goals-habits.ts:369 |
| POST /api/schedule | server/routes.ts:3741; server/routes/goals-habits.ts:374 |
| PATCH /api/schedule/:id | server/routes.ts:3753; server/routes/goals-habits.ts:386 |
| DELETE /api/schedule/:id | server/routes.ts:3773; server/routes/goals-habits.ts:405 |
| GET /api/checkins | server/routes.ts:3786; server/routes/checkins-blueprint.ts:11 |
| GET /api/progress | server/routes.ts:3792; server/routes/checkins-blueprint.ts:17 |
| GET /api/insight | server/routes.ts:3805; server/routes/checkins-blueprint.ts:30 |
| POST /api/insights/analyze | server/routes.ts:3841; server/routes/checkins-blueprint.ts:66 |
| GET /api/blueprint | server/routes.ts:3876; server/routes/checkins-blueprint.ts:101 |
| PATCH /api/blueprint | server/routes.ts:3907; server/routes/checkins-blueprint.ts:132 |
| POST /api/blueprint/baseline | server/routes.ts:3928; server/routes/checkins-blueprint.ts:146 |
| POST /api/blueprint/signals | server/routes.ts:3960; server/routes/checkins-blueprint.ts:171 |
| GET /api/blueprint/actions | server/routes.ts:3992; server/routes/checkins-blueprint.ts:196 |
| POST /api/blueprint/actions | server/routes.ts:4006; server/routes/checkins-blueprint.ts:210 |
| PATCH /api/blueprint/actions/:id | server/routes.ts:4025; server/routes/checkins-blueprint.ts:229 |
| DELETE /api/blueprint/actions/:id | server/routes.ts:4047; server/routes/checkins-blueprint.ts:247 |
| POST /api/blueprint/support | server/routes.ts:4056; server/routes/checkins-blueprint.ts:256 |
| GET /api/blueprint/reflections | server/routes.ts:4081; server/routes/checkins-blueprint.ts:281 |
| POST /api/blueprint/reflections | server/routes.ts:4095; server/routes/checkins-blueprint.ts:295 |
| PATCH /api/blueprint/reflections/:id | server/routes.ts:4114; server/routes/checkins-blueprint.ts:314 |
| DELETE /api/blueprint/reflections/:id | server/routes.ts:4136; server/routes/checkins-blueprint.ts:332 |
| GET /api/routines | server/routes.ts:4145; server/routes/checkins-blueprint.ts:341 |
| POST /api/routines | server/routes.ts:4154; server/routes/checkins-blueprint.ts:350 |
| PATCH /api/routines/:id | server/routes.ts:4167; server/routes/checkins-blueprint.ts:363 |
| DELETE /api/routines/:id | server/routes.ts:4185; server/routes/checkins-blueprint.ts:377 |
| POST /api/routines/generate-steps | server/routes.ts:4207; server/routes/routines-browse.ts:14 |
| GET /api/browse/ai-articles | server/routes.ts:4301; server/routes/routines-browse.ts:111 |
| GET /api/browse/for-you | server/routes.ts:4449; server/routes/routines-browse.ts:259 |
| GET /api/tasks | server/routes.ts:4629; server/routes/tasks-projects.ts:9 |
| POST /api/tasks | server/routes.ts:4638; server/routes/tasks-projects.ts:18 |
| PATCH /api/tasks/:id | server/routes.ts:4651; server/routes/tasks-projects.ts:31 |
| DELETE /api/tasks/:id | server/routes.ts:4718; server/routes/tasks-projects.ts:63 |
| GET /api/projects | server/routes.ts:4737; server/routes/tasks-projects.ts:76 |
| GET /api/projects/:id | server/routes.ts:4746; server/routes/tasks-projects.ts:85 |
| POST /api/projects | server/routes.ts:4758; server/routes/tasks-projects.ts:97 |
| PATCH /api/projects/:id | server/routes.ts:4771; server/routes/tasks-projects.ts:110 |
| DELETE /api/projects/:id | server/routes.ts:4787; server/routes/tasks-projects.ts:122 |
| GET /api/projects/:id/chats | server/routes.ts:4799; server/routes/tasks-projects.ts:134 |
| POST /api/projects/:id/chats | server/routes.ts:4808; server/routes/tasks-projects.ts:143 |
| GET /api/calendar | server/routes.ts:4824; server/routes/calendar-routes.ts:17 |
| GET /api/calendar/ical-token | server/routes.ts:4845; server/routes/calendar-routes.ts:70 |
| GET /api/ical/:token | server/routes.ts:4852; server/routes/calendar-routes.ts:77 |
| GET /api/calendar/:id | server/routes.ts:4896; server/routes/calendar-routes.ts:121 |
| POST /api/calendar | server/routes.ts:4908; server/routes/calendar-routes.ts:133 |
| PATCH /api/calendar/:id | server/routes.ts:4921; server/routes/calendar-routes.ts:146 |
| DELETE /api/calendar/:id | server/routes.ts:4948; server/routes/calendar-routes.ts:158 |
| GET /api/calendar/:eventId/tasks | server/routes.ts:4967; server/routes/calendar-routes.ts:171 |
| POST /api/calendar/:eventId/tasks | server/routes.ts:4976; server/routes/calendar-routes.ts:180 |
| PATCH /api/calendar/tasks/:taskId | server/routes.ts:5003; server/routes/calendar-routes.ts:195 |
| DELETE /api/calendar/tasks/:taskId | server/routes.ts:5017; server/routes/calendar-routes.ts:205 |
| POST /api/calendar/:eventId/suggest-tasks | server/routes.ts:5027; server/routes/calendar-routes.ts:215 |
| GET /api/profile/lifestyle-preferences | server/routes.ts:5160; server/routes/profile-challenges.ts:10 |
| POST /api/profile/lifestyle-preferences | server/routes.ts:5169; server/routes/profile-challenges.ts:19 |
| GET /api/profile | server/routes.ts:5186; server/routes/profile-challenges.ts:36 |
| POST /api/profile | server/routes.ts:5195; server/routes/profile-challenges.ts:45 |
| PATCH /api/profile | server/routes.ts:5213; server/routes/profile-challenges.ts:63 |
| GET /api/challenges | server/routes.ts:5238; server/routes/profile-challenges.ts:78 |
| GET /api/challenges/:id | server/routes.ts:5247; server/routes/profile-challenges.ts:87 |
| POST /api/challenges | server/routes.ts:5259; server/routes/profile-challenges.ts:99 |
| PATCH /api/challenges/:id | server/routes.ts:5272; server/routes/profile-challenges.ts:112 |
| DELETE /api/challenges/:id | server/routes.ts:5288; server/routes/profile-challenges.ts:124 |
| POST /api/body-scans | server/routes.ts:5303; server/routes/profile-challenges.ts:139 |
| POST /api/body-scan/analyze | server/routes.ts:5310; server/routes/profile-challenges.ts:146 |
| GET /api/my-plan | server/routes.ts:5354; server/routes/content-feed.ts:11 |
| GET /api/wellness-content | server/routes.ts:5413; server/routes/content-feed.ts:70 |
| GET /api/wellness-content/:id | server/routes.ts:5422; server/routes/content-feed.ts:79 |
| GET /api/saved-content | server/routes.ts:5435; server/routes/content-feed.ts:92 |
| POST /api/saved-content | server/routes.ts:5444; server/routes/content-feed.ts:101 |
| PATCH /api/saved-content/:id | server/routes.ts:5460; server/routes/content-feed.ts:117 |
| DELETE /api/saved-content/:id | server/routes.ts:5480; server/routes/content-feed.ts:133 |
| POST /api/feed-interactions | server/routes.ts:5571; server/routes/content-feed.ts:149 |
| GET /api/feed-interactions/not-interested | server/routes.ts:5587; server/routes/content-feed.ts:165 |
| POST /api/feed/add-to-schedule | server/routes.ts:5600; server/routes/content-feed.ts:178 |
| POST /api/explore/youtube | server/routes.ts:5701; server/routes/content-feed.ts:279 |
| POST /api/explore/articles | server/routes.ts:5758; server/routes/content-feed.ts:336 |
| POST /api/explore/exercises | server/routes.ts:5814; server/routes/content-feed.ts:392 |
| GET /api/explore/suggestions | server/routes.ts:5877; server/routes/content-feed.ts:455 |
| GET /api/system-modules | server/routes.ts:5981; server/routes/system-modules.ts:9 |
| GET /api/system-modules/:id | server/routes.ts:5990; server/routes/system-modules.ts:18 |
| POST /api/system-modules | server/routes.ts:6003; server/routes/system-modules.ts:30 |
| PATCH /api/system-modules/:id | server/routes.ts:6016; server/routes/system-modules.ts:43 |
| DELETE /api/system-modules/:id | server/routes.ts:6037; server/routes/system-modules.ts:60 |
| GET /api/schedule-events | server/routes.ts:6051; server/routes/system-modules.ts:69 |
| POST /api/schedule-events | server/routes.ts:6066; server/routes/system-modules.ts:84 |
| PATCH /api/schedule-events/:id | server/routes.ts:6079; server/routes/system-modules.ts:97 |
| DELETE /api/schedule-events/:id | server/routes.ts:6100; server/routes/system-modules.ts:114 |
| GET /api/system-preferences | server/routes.ts:6114; server/routes/system-modules.ts:123 |
| POST /api/system-preferences | server/routes.ts:6123; server/routes/system-modules.ts:132 |
| PATCH /api/system-preferences | server/routes.ts:6141; server/routes/system-modules.ts:150 |
| POST /api/documents/upload | server/routes.ts:6172; server/routes/documents.ts:15 |
| POST /api/documents/:id/analyze | server/routes.ts:6242; server/routes/documents.ts:84 |
| GET /api/documents/:id | server/routes.ts:6336; server/routes/documents.ts:178 |
| PATCH /api/documents/:id/items | server/routes.ts:6354; server/routes/documents.ts:196 |
| POST /api/documents/:id/commit | server/routes.ts:6391; server/routes/documents.ts:219 |
| GET /api/documents | server/routes.ts:6532; server/routes/documents.ts:360 |
| POST /api/import/upload | server/routes.ts:6542; server/routes/import-routes.ts:15 |
| POST /api/import/analyze/:documentId | server/routes.ts:6610; server/routes/import-routes.ts:83 |
| POST /api/import/commit/:documentId | server/routes.ts:6640; server/routes/import-routes.ts:113 |
| POST /api/import/workout/:documentId | server/routes.ts:6716; server/routes/import-routes.ts:189 |
| POST /api/import/calendar/:documentId | server/routes.ts:6772; server/routes/import-routes.ts:245 |
| GET /api/meal-plans | server/routes.ts:6827; server/routes/plans-shopping.ts:8 |
| PATCH /api/meal-plans/:id | server/routes.ts:6837; server/routes/plans-shopping.ts:18 |
| GET /api/meal-plans/:id/meals | server/routes.ts:6868; server/routes/plans-shopping.ts:39 |
| PATCH /api/meals/:id | server/routes.ts:6882; server/routes/plans-shopping.ts:53 |
| GET /api/import/drafts | server/routes.ts:6903; server/routes/plans-shopping.ts:84 |
| GET /api/workout-plans | server/routes.ts:6915; server/routes/plans-shopping.ts:96 |
| GET /api/workout-plans/:id | server/routes.ts:6924; server/routes/plans-shopping.ts:105 |
| POST /api/workout-plans | server/routes.ts:6936; server/routes/plans-shopping.ts:117 |
| PATCH /api/workout-plans/:id | server/routes.ts:6964; server/routes/plans-shopping.ts:134 |
| DELETE /api/workout-plans/:id | server/routes.ts:6988; server/routes/plans-shopping.ts:159 |
| GET /api/workout-plans/:id/exercises | server/routes.ts:7001; server/routes/plans-shopping.ts:172 |
| GET /api/exercises | server/routes.ts:7014; server/routes/plans-shopping.ts:185 |
| PATCH /api/exercises/:id | server/routes.ts:7023; server/routes/plans-shopping.ts:194 |
| GET /api/workout-sessions | server/routes.ts:7045; server/routes/plans-shopping.ts:229 |
| GET /api/workout-sessions/:id | server/routes.ts:7054; server/routes/plans-shopping.ts:238 |
| POST /api/workout-sessions | server/routes.ts:7067; server/routes/plans-shopping.ts:251 |
| PATCH /api/workout-sessions/:id | server/routes.ts:7092; server/routes/plans-shopping.ts:276 |
| DELETE /api/workout-sessions/:id | server/routes.ts:7128; server/routes/plans-shopping.ts:320 |
| PUT /api/workout-sessions/:id/steps/:stepIndex | server/routes.ts:7142; server/routes/plans-shopping.ts:334 |
| GET /api/meal-prep-preferences | server/routes.ts:7178; server/routes/plans-shopping.ts:375 |
| POST /api/meal-prep-preferences | server/routes.ts:7189; server/routes/plans-shopping.ts:386 |
| GET /api/shopping-lists | server/routes.ts:7209; server/routes/plans-shopping.ts:406 |
| GET /api/shopping-lists/:id | server/routes.ts:7220; server/routes/plans-shopping.ts:417 |
| POST /api/shopping-lists | server/routes.ts:7235; server/routes/plans-shopping.ts:432 |
| PATCH /api/shopping-lists/:id | server/routes.ts:7263; server/routes/plans-shopping.ts:460 |
| DELETE /api/shopping-lists/:id | server/routes.ts:7282; server/routes/plans-shopping.ts:475 |
| POST /api/shopping-lists/:id/items | server/routes.ts:7297; server/routes/plans-shopping.ts:490 |
| PATCH /api/shopping-lists/:listId/items/:itemId | server/routes.ts:7339; server/routes/plans-shopping.ts:532 |
| DELETE /api/shopping-lists/:listId/items/:itemId | server/routes.ts:7358; server/routes/plans-shopping.ts:547 |
| POST /api/shopping-lists/generate-from-plan/:planId | server/routes.ts:7373; server/routes/plans-shopping.ts:562 |
| POST /api/life-system/extract | server/routes.ts:7440; server/routes/life-system-extract.ts:12 |
| POST /api/life-system/save-items | server/routes.ts:7529; server/routes/life-system-extract.ts:101 |
| GET /api/astrology/chart | server/routes.ts:7967; server/routes/astrology.ts:12 |
| POST /api/astrology/chart | server/routes.ts:7981; server/routes/astrology.ts:26 |
| POST /api/astrology/calculate | server/routes.ts:8073; server/routes/astrology.ts:118 |
| POST /api/local-resources/search | server/routes.ts:8108; server/routes/local-resources.ts:7 |
| GET /api/auth/role | server/routes.ts:8260; server/routes/admin-progress.ts:23 |
| GET /api/admin/metrics/summary | server/routes.ts:8402; server/routes/admin-progress.ts:48 |
| GET /api/admin/metrics/funnel | server/routes.ts:8441; server/routes/admin-progress.ts:87 |
| GET /api/admin/metrics/switches | server/routes.ts:8465; server/routes/admin-progress.ts:111 |
| GET /api/admin/metrics/recommendations | server/routes.ts:8505; server/routes/admin-progress.ts:151 |
| GET /api/admin/metrics/timeband | server/routes.ts:8532; server/routes/admin-progress.ts:178 |
| GET /api/admin/metrics/flags | server/routes.ts:8562; server/routes/admin-progress.ts:208 |
| GET /api/admin/metrics/errors | server/routes.ts:8580; server/routes/admin-progress.ts:226 |
| GET /api/admin/analytics | server/routes.ts:8599; server/routes/admin-progress.ts:245 |
| GET /api/progress/summary | server/routes.ts:8612; server/routes/admin-progress.ts:258 |
| GET /api/progress/switches | server/routes.ts:8644; server/routes/admin-progress.ts:290 |
| GET /api/progress/patterns | server/routes.ts:8667; server/routes/admin-progress.ts:313 |
| GET /api/recommendation/today | server/routes.ts:8699; server/routes/admin-progress.ts:345 |
| GET /api/user/progress | server/routes.ts:8722; server/routes/admin-progress.ts:368 |
| GET /api/astrology/predictions | server/routes.ts:8738; server/routes/admin-progress.ts:384 |
| POST /api/astrology/predictions | server/routes.ts:8752; server/routes/admin-progress.ts:398 |
| GET /api/dimension-blueprints | server/routes.ts:8774; server/routes/wellness-tracking.ts:10 |
| POST /api/dimension-blueprints | server/routes.ts:8786; server/routes/wellness-tracking.ts:22 |
| PATCH /api/dimension-blueprints/:id | server/routes.ts:8803; server/routes/wellness-tracking.ts:39 |
| GET /api/reset-protocol | server/routes.ts:8827; server/routes/wellness-tracking.ts:59 |
| POST /api/reset-protocol | server/routes.ts:8838; server/routes/wellness-tracking.ts:70 |
| PATCH /api/reset-protocol/:id | server/routes.ts:8855; server/routes/wellness-tracking.ts:87 |
| POST /api/patterns | server/routes.ts:8891; server/routes/wellness-tracking.ts:119 |
| GET /api/tracking-logs | server/routes.ts:8909; server/routes/wellness-tracking.ts:137 |
| POST /api/tracking-logs | server/routes.ts:8922; server/routes/wellness-tracking.ts:150 |
| GET /api/meal-logs | server/routes.ts:8940; server/routes/wellness-tracking.ts:168 |
| POST /api/meal-logs | server/routes.ts:8952; server/routes/wellness-tracking.ts:180 |
| GET /api/water-logs | server/routes.ts:8970; server/routes/wellness-tracking.ts:198 |
| POST /api/water-logs | server/routes.ts:8982; server/routes/wellness-tracking.ts:210 |
| GET /api/universal-plans | server/routes.ts:9000; server/routes/wellness-tracking.ts:228 |
| POST /api/universal-plans | server/routes.ts:9012; server/routes/wellness-tracking.ts:240 |
| PATCH /api/universal-plans/:id | server/routes.ts:9029; server/routes/wellness-tracking.ts:257 |
| GET /api/completion-status | server/routes.ts:9053; server/routes/wellness-tracking.ts:277 |
| POST /api/completion-status | server/routes.ts:9077; server/routes/wellness-tracking.ts:301 |
| GET /api/achievements | server/routes.ts:9105; server/routes/wellness-tracking.ts:329 |
| POST /api/achievements | server/routes.ts:9115; server/routes/wellness-tracking.ts:339 |
| GET /api/streaks | server/routes.ts:9129; server/routes/wellness-tracking.ts:353 |
| POST /api/streaks | server/routes.ts:9143; server/routes/wellness-tracking.ts:367 |
| PATCH /api/streaks/:id | server/routes.ts:9156; server/routes/wellness-tracking.ts:380 |
| GET /api/life-dimension-assessments | server/routes.ts:9190; server/routes/dimensions-config.ts:13 |
| POST /api/life-dimension-assessments | server/routes.ts:9201; server/routes/dimensions-config.ts:24 |
| GET /api/dimension-systems | server/routes.ts:9219; server/routes/dimensions-config.ts:42 |
| POST /api/dimension-systems | server/routes.ts:9231; server/routes/dimensions-config.ts:54 |
| PATCH /api/dimension-systems/:id | server/routes.ts:9248; server/routes/dimensions-config.ts:71 |
| DELETE /api/dimension-systems/:id | server/routes.ts:9270; server/routes/dimensions-config.ts:86 |
| GET /api/wellness-preferences | server/routes.ts:9283; server/routes/dimensions-config.ts:99 |
| POST /api/wellness-preferences | server/routes.ts:9294; server/routes/dimensions-config.ts:110 |
| PATCH /api/wellness-preferences/:id | server/routes.ts:9311; server/routes/dimensions-config.ts:127 |
| GET /api/cosmic/consent | server/routes.ts:9335; server/routes/dimensions-config.ts:151 |
| PATCH /api/cosmic/consent | server/routes.ts:9349; server/routes/dimensions-config.ts:165 |
| GET /api/user-values-rules | server/routes.ts:9394; server/routes/dimensions-config.ts:199 |
| POST /api/user-values-rules | server/routes.ts:9405; server/routes/dimensions-config.ts:210 |
| PATCH /api/user-values-rules/:id | server/routes.ts:9422; server/routes/dimensions-config.ts:227 |
| GET /api/feature-settings | server/routes.ts:9445; server/routes/dimensions-config.ts:247 |
| POST /api/feature-settings | server/routes.ts:9456; server/routes/dimensions-config.ts:258 |
| PATCH /api/feature-settings/:id | server/routes.ts:9473; server/routes/dimensions-config.ts:275 |
| GET /api/household-cleaning-tasks | server/routes.ts:9496; server/routes/household.ts:10 |
| POST /api/household-cleaning-tasks | server/routes.ts:9507; server/routes/household.ts:21 |
| PATCH /api/household-cleaning-tasks/:id | server/routes.ts:9524; server/routes/household.ts:38 |
| DELETE /api/household-cleaning-tasks/:id | server/routes.ts:9546; server/routes/household.ts:53 |
| GET /api/household-laundry-schedule | server/routes.ts:9559; server/routes/household.ts:66 |
| POST /api/household-laundry-schedule | server/routes.ts:9570; server/routes/household.ts:77 |
| PATCH /api/household-laundry-schedule/:id | server/routes.ts:9587; server/routes/household.ts:94 |
| DELETE /api/household-laundry-schedule/:id | server/routes.ts:9609; server/routes/household.ts:109 |
| GET /api/ai-feature-usage | server/routes.ts:9622; server/routes/ai-features.ts:10 |
| POST /api/ai-feature-usage/track | server/routes.ts:9638; server/routes/ai-features.ts:26 |
| GET /api/ai-feature-usage/most-used | server/routes.ts:9653; server/routes/ai-features.ts:41 |
| GET /api/ai-suggestions | server/routes.ts:9672; server/routes/ai-features.ts:60 |
| POST /api/ai-suggestions | server/routes.ts:9684; server/routes/ai-features.ts:72 |
| PATCH /api/ai-suggestions/:id | server/routes.ts:9701; server/routes/ai-features.ts:89 |
| GET /api/insights | server/routes.ts:9739; server/routes/ai-features.ts:123 |
| POST /api/insights | server/routes.ts:9752; server/routes/ai-features.ts:136 |
| POST /api/insights/bulk | server/routes.ts:9768; server/routes/ai-features.ts:152 |
| PATCH /api/insights/:id | server/routes.ts:9790; server/routes/ai-features.ts:174 |
| DELETE /api/insights/:id | server/routes.ts:9816; server/routes/ai-features.ts:193 |
| POST /api/dw/processConversation | server/routes.ts:9850; server/routes/dw-process.ts:15 |
| POST /api/dw/processConversation/preview | server/routes.ts:9914; server/routes/dw-process.ts:79 |
| GET /api/dw/latestInsight | server/routes.ts:9935; server/routes/dw-process.ts:100 |
| GET /api/dw/insights | server/routes.ts:9947; server/routes/dw-process.ts:112 |
| GET /api/dw/latestJournal | server/routes.ts:9960; server/routes/dw-process.ts:125 |
| GET /api/dw/journalEntries | server/routes.ts:9972; server/routes/dw-process.ts:137 |
| GET /api/dw/followups | server/routes.ts:9985; server/routes/dw-process.ts:150 |
| PATCH /api/dw/followups/:id | server/routes.ts:9999; server/routes/dw-process.ts:164 |
| GET /api/elevation/check | server/routes.ts:10145; server/routes/elevation-check.ts:14 |
| POST /api/elevation/check | server/routes.ts:10166; server/routes/elevation-check.ts:35 |
| POST /api/support/detailed-report | server/routes.ts:10265; server/routes/support-detailed.ts:50 |
| POST /api/elevation-plans/preview | server/routes.ts:10404; server/routes/elevation-plans.ts:17 |
| POST /api/elevation-plans/draft | server/routes.ts:10421; server/routes/elevation-plans.ts:34 |
| GET /api/elevation-plans/active | server/routes.ts:10534; server/routes/elevation-plans.ts:147 |
| GET /api/elevation-plans | server/routes.ts:10551; server/routes/elevation-plans.ts:164 |
| GET /api/elevation-plans/:id | server/routes.ts:10564; server/routes/elevation-plans.ts:177 |
| PATCH /api/elevation-plans/:id | server/routes.ts:10581; server/routes/elevation-plans.ts:194 |
| PATCH /api/elevation-plan-actions/:id | server/routes.ts:10657; server/routes/elevation-plans.ts:270 |
| GET /api/weekly-review/:planId | server/routes.ts:10692; server/routes/weekly-review.ts:16 |
| POST /api/weekly-review/:planId | server/routes.ts:10750; server/routes/weekly-review.ts:88 |
| POST /api/elevation-plan-actions/:id/add-to-calendar | server/routes.ts:10805; server/routes/elevation-actions.ts:12 |
| DELETE /api/elevation-plan-actions/:id/remove-from-calendar | server/routes.ts:10857; server/routes/elevation-actions.ts:64 |
| POST /api/elevation-plan-actions/:id/add-to-tasks | server/routes.ts:10879; server/routes/elevation-actions.ts:86 |
| DELETE /api/elevation-plan-actions/:id/remove-from-tasks | server/routes.ts:10921; server/routes/elevation-actions.ts:128 |
| GET /api/reminders | server/routes.ts:10945; server/routes/reminders.ts:10 |
| POST /api/reminders | server/routes.ts:10958; server/routes/reminders.ts:23 |
| PATCH /api/reminders/:id | server/routes.ts:10974; server/routes/reminders.ts:39 |
| POST /api/reminders/cancel-by-source | server/routes.ts:11004; server/routes/reminders.ts:64 |
| GET /api/learning-profile | server/routes.ts:11025; server/routes/learning-profile.ts:12 |
| PATCH /api/learning-profile | server/routes.ts:11051; server/routes/learning-profile.ts:38 |
| POST /api/learning-profile/reset | server/routes.ts:11067; server/routes/learning-profile.ts:54 |
| POST /api/learning-profile/auto-update | server/routes.ts:11080; server/routes/learning-profile.ts:67 |
| POST /api/analytics/events | server/routes.ts:11246; server/routes/analytics-health.ts:24 |
| GET /api/health/ai | server/routes.ts:11292; server/routes/analytics-health.ts:68 |
| GET /api/health/email | server/routes.ts:11303; server/routes/analytics-health.ts:79 |
| GET /api/ocr/status | server/routes.ts:11330; server/routes/analytics-health.ts:106 |
| POST /api/week-planner/chat | server/routes.ts:11357; server/routes/week-planner.ts:15 |
| POST /api/week-planner/confirm | server/routes.ts:11490; server/routes/week-planner.ts:148 |
| GET /api/browse/entertainment | server/routes.ts:11593; server/routes/browse-misc.ts:12 |
| GET /api/browse/activities | server/routes.ts:11668; server/routes/browse-misc.ts:87 |
| GET /api/browse/learning | server/routes.ts:11740; server/routes/browse-misc.ts:159 |
| GET /api/discover/feed | server/routes.ts:11846; server/routes/discover-feed.ts:14 |
| GET /api/notifications | server/routes.ts:12109; server/routes/notifications.ts:9 |
| GET /api/notifications/count | server/routes.ts:12119; server/routes/notifications.ts:19 |
| PUT /api/notifications/:id/read | server/routes.ts:12128; server/routes/notifications.ts:28 |
| PUT /api/notifications/read-all | server/routes.ts:12137; server/routes/notifications.ts:37 |
| DELETE /api/notifications/:id | server/routes.ts:12146; server/routes/notifications.ts:46 |
| POST /api/notifications/dw-daily | server/routes.ts:12156; server/routes/notifications.ts:56 |
| GET /api/users/check-username | server/routes.ts:12200; server/routes/users.ts:11 |
| POST /api/users/set-username | server/routes.ts:12212; server/routes/users.ts:23 |
| PATCH /api/users/me | server/routes.ts:12227; server/routes/users.ts:38 |
| GET /api/discover/filter | server/routes.ts:12249; server/routes/users.ts:53 |
| POST /api/life-system/import/parse | server/routes.ts:12286; server/routes/life-system-import.ts:11 |
| POST /api/life-system/import/apply | server/routes.ts:12305; server/routes/life-system-import.ts:30 |
| POST /api/life-system/import/check-conflicts | server/routes.ts:12847; server/routes/life-system-import.ts:572 |
| POST /api/tts | server/routes.ts:12883; server/routes/media-misc.ts:13 |
| POST /api/transcribe | server/routes.ts:12918; server/routes/media-misc.ts:48 |
| POST /api/assistant/log | server/routes.ts:12943; server/routes/media-misc.ts:106 |
| GET /api/workout-sessions/analytics | server/routes.ts:12961; server/routes/health-metrics.ts:9 |
| POST /api/push/subscribe | server/routes.ts:13014; server/routes/health-metrics.ts:62 |
| DELETE /api/push/subscribe | server/routes.ts:13037; server/routes/health-metrics.ts:83 |
| GET /api/push/vapid-key | server/routes.ts:13084; server/routes/health-metrics.ts:98 |
| GET /api/health-metrics | server/routes.ts:13101; server/routes/health-metrics.ts:104 |
| POST /api/health-metrics | server/routes.ts:13129; server/routes/health-metrics.ts:132 |
| DELETE /api/health-metrics/:id | server/routes.ts:13161; server/routes/health-metrics.ts:164 |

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
| activityCompletions | activity_completions | shared/schema.ts:1978 |
| trackerSettings | tracker_settings | shared/schema.ts:2005 |
| wearableDevices | wearable_devices | shared/schema.ts:2033 |
| wearableData | wearable_data | shared/schema.ts:2058 |
| astrologyPredictions | astrology_predictions | shared/schema.ts:2096 |
| dimensionBlueprints | dimension_blueprints | shared/schema.ts:2135 |
| resetProtocol | reset_protocol | shared/schema.ts:2153 |
| userPatterns | user_patterns | shared/schema.ts:2171 |
| trackingLogs | tracking_logs | shared/schema.ts:2191 |
| mealLogs | meal_logs | shared/schema.ts:2209 |
| waterLogs | water_logs | shared/schema.ts:2233 |
| lifeDimensionAssessments | life_dimension_assessments | shared/schema.ts:2251 |
| dimensionSystems | dimension_systems | shared/schema.ts:2267 |
| wellnessPreferences | wellness_preferences | shared/schema.ts:2295 |
| userValuesRules | user_values_rules | shared/schema.ts:2329 |
| featureSettings | feature_settings | shared/schema.ts:2362 |
| householdCleaningTasks | household_cleaning_tasks | shared/schema.ts:2387 |
| householdLaundrySchedule | household_laundry_schedule | shared/schema.ts:2412 |
| aiFeatureUsage | ai_feature_usage | shared/schema.ts:2436 |
| aiSuggestions | ai_suggestions | shared/schema.ts:2457 |
| universalPlans | universal_plans | shared/schema.ts:2476 |
| completionStatus | completion_status | shared/schema.ts:2502 |
| achievements | achievements | shared/schema.ts:2519 |
| streaks | streaks | shared/schema.ts:2543 |
| taskAccountability | task_accountability | shared/schema.ts:2562 |
| accountabilityStats | accountability_stats | shared/schema.ts:2596 |
| notificationPreferences | notification_preferences | shared/schema.ts:2629 |
| operatingCyclePreferences | operating_cycle_preferences | shared/schema.ts:2678 |
| operatingCycleNoticeLedger | operating_cycle_notice_ledger | shared/schema.ts:2689 |
| vapidKeys | vapid_keys | shared/schema.ts:2725 |
| reminderLedger | reminder_ledger | shared/schema.ts:2739 |
| schedulerLeases | scheduler_leases | shared/schema.ts:2756 |
| monitoringAlerts | monitoring_alerts | shared/schema.ts:2769 |
| conversationInsights | conversation_insights | shared/schema.ts:2777 |
| dwConversationProcessingLog | dw_conversation_processing_log | shared/schema.ts:2818 |
| dwInsights | dw_insights | shared/schema.ts:3012 |
| dwJournalEntries | dw_journal_entries | shared/schema.ts:3044 |
| moodInsights | mood_insights | shared/schema.ts:3064 |
| dailyBriefs | daily_briefs | shared/schema.ts:3140 |
| dailyBriefTaps | daily_brief_taps | shared/schema.ts:3176 |
| dailyBriefPreferences | daily_brief_preferences | shared/schema.ts:3202 |
| dwFollowups | dw_followups | shared/schema.ts:3227 |
| elevationChecks | elevation_checks | shared/schema.ts:3269 |
| elevationPlans | elevation_plans | shared/schema.ts:3307 |
| elevationPlanDays | elevation_plan_days | shared/schema.ts:3343 |
| elevationPlanActions | elevation_plan_actions | shared/schema.ts:3366 |
| reminders | reminders | shared/schema.ts:3413 |
| userLearningProfile | user_learning_profile | shared/schema.ts:3453 |
| weeklyPlanReviews | weekly_plan_reviews | shared/schema.ts:3501 |
| accountabilityPartners | accountability_partners | shared/schema.ts:3553 |
| notifications | notifications | shared/schema.ts:3605 |
| eveningCheckIns | evening_check_ins | shared/schema.ts:3630 |
| pushSubscriptions | push_subscriptions | shared/schema.ts:3650 |
| healthMetrics | health_metrics | shared/schema.ts:3677 |
| lifeSystemPillars | life_system_pillars | shared/schema.ts:3700 |
| lifeSystemProjects | life_system_projects | shared/schema.ts:3728 |
| lifeSystemDocuments | life_system_documents | shared/schema.ts:3759 |
| triggerEvents | trigger_events | shared/schema.ts:3778 |
| dwRolePicks | dw_role_picks | shared/schema.ts:3816 |
| financialAccounts | financial_accounts | shared/schema.ts:3867 |
| transactions | transactions | shared/schema.ts:3892 |
| budgets | budgets | shared/schema.ts:3931 |
| investmentHoldings | investment_holdings | shared/schema.ts:3950 |
| netWorthSnapshots | net_worth_snapshots | shared/schema.ts:3977 |
| plaidItems | plaid_items | shared/schema.ts:3997 |
| savingsGoals | savings_goals | shared/schema.ts:4032 |
| savingsGoalRules | savings_goal_rules | shared/schema.ts:4064 |
| meditationLibrary | meditation_library | shared/schema.ts:4104 |
| meditationSessions | meditation_sessions | shared/schema.ts:4126 |
| prayerEntries | prayer_entries | shared/schema.ts:4146 |
| screenTimeUsage | screen_time_usage | shared/schema.ts:4177 |
| wearableSyncJobs | wearable_sync_jobs | shared/schema.ts:4197 |
| importedConversations | imported_conversations | shared/schema.ts:4221 |
| learningThreads | learning_threads | shared/schema.ts:4456 |
| roleMaps | role_maps | shared/schema.ts:4512 |
| roleMapInterviews | role_map_interviews | shared/schema.ts:4548 |
| communityProfiles | community_profiles | shared/schema.ts:4580 |
| communityBoards | community_boards | shared/schema.ts:4605 |
| communityPosts | community_posts | shared/schema.ts:4620 |
| communityReplies | community_replies | shared/schema.ts:4647 |
| communityReactions | community_reactions | shared/schema.ts:4663 |
| communityReports | community_reports | shared/schema.ts:4682 |
| communityBlocks | community_blocks | shared/schema.ts:4696 |
| groupChallenges | group_challenges | shared/schema.ts:4720 |
| groupChallengeParticipants | group_challenge_participants | shared/schema.ts:4746 |
| groupChallengeCheckins | group_challenge_checkins | shared/schema.ts:4763 |
| growthSnapshots | growth_snapshots | shared/schema.ts:4786 |
| todayCheckins | today_checkins | shared/schema.ts:4829 |
| tourProgress | tour_progress | shared/schema.ts:4857 |
| whatsNewSeen | whats_new_seen | shared/schema.ts:4878 |
| returnEvents | return_events | shared/schema.ts:4905 |
| energyPractices | energy_practices | shared/schema.ts:4920 |
| pillarCheckins | pillar_checkins | shared/schema.ts:4952 |
| transformationJourneys | transformation_journeys | shared/schema.ts:4980 |
| lifeOsProfiles | life_os_profiles | shared/schema.ts:4994 |
| adaptiveTransitionPreferences | adaptive_transition_preferences | shared/schema.ts:5006 |
| adaptiveTransitionRecords | adaptive_transition_records | shared/schema.ts:5012 |
| dwJourneys | dw_journeys | shared/schema.ts:5025 |
| dwExecutionPreferences | dw_execution_preferences | shared/schema.ts:5033 |
| dwExecutionAssignments | dw_execution_assignments | shared/schema.ts:5041 |
| dwExecutionEvents | dw_execution_events | shared/schema.ts:5064 |
| dwKnowledgeCredentials | dw_knowledge_credentials | shared/schema.ts:5075 |
| dwKnowledgeSources | dw_knowledge_sources | shared/schema.ts:5082 |
| dwKnowledgeVersions | dw_knowledge_versions | shared/schema.ts:5102 |
| dwKnowledgeLinks | dw_knowledge_links | shared/schema.ts:5109 |
| dwWorkerChecks | dw_worker_checks | shared/schema.ts:5118 |
| dwRecoveryCycles | dw_recovery_cycles | shared/schema.ts:5128 |
| dwSupportPreferences | dw_support_preferences | shared/schema.ts:5136 |
| togetherSessions | dw_together_sessions | shared/schema.ts:5143 |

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
