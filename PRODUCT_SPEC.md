# PIKU

## A little life of its own.

### A companion living on a Sprite.

**Project specification · Product, gameplay, intelligence, systems,
infrastructure and delivery**\
**Hackathon:** Fly.io Hack-mas 2026\
**Status:** Build specification --- visual design and 3D asset
production intentionally deferred\
**Product name:** PIKU\
**Public-facing description:** A companion living on a Sprite.

------------------------------------------------------------------------

# 0. Purpose of this document

This is the end-to-end product and engineering specification for PIKU.
It is intended to be handed to a coding agent and used as the source of
truth for implementation.

It defines the product, user experience, gameplay systems, simulation,
personality and memory architecture, social world, backend, Sprite
runtime, connector integration, data model, security, operations,
testing, deployment, hackathon compliance and demonstration
requirements.

It does **not** prescribe final visual designs, creature appearance, art
direction, UI styling, exact 3D models, clothing designs, accessory
designs, environments or animation aesthetics. Those are a separate
Blender-led production workstream and will be specified later.

Do not reduce the product to a static virtual pet, a chatbot with a 3D
avatar, or a scripted demo. Build the underlying systems so the
experience can become a persistent, evolving companion world.

## Product definition

PIKU is a persistent 3D virtual-life experience in which a player
receives an egg, hatches one companion, raises it and develops a
relationship with it. Through care, play, exploration, adventures and
social experiences, the companion develops its own personality,
interests, habits, emotions, memories and relationships.

Each companion has an individual persistent runtime on a Fly.io Sprite.
When its owner leaves, PIKU advances the companion's life through
scheduled, bounded simulation cycles. The companion can choose eligible
activities, explore destinations, meet other companions through the
shared-world service, discover items and record verified experiences.
When the owner returns, they can catch up through the companion's diary,
memories, current state and conversation.

**PIKU is not a pet the player fully controls. It is an individual the
player raises, influences and gets to know.**

## Product identity decisions --- fixed

-   Product name: **PIKU**
-   Tagline: **A little life of its own.**
-   Public-facing descriptor: **A companion living on a Sprite.**
-   Pet creation: Every player starts with an egg.
-   Ownership: One primary companion per player.
-   Social model: Shared world where companions owned by different
    players can encounter and interact.
-   3D asset production: Blender, later workstream.
-   Visual designs: Deferred. Do not invent or lock final art direction
    in this specification.
-   Product scope: Build the actual systems, not a fake or purely
    scripted prototype.
-   Hackathon requirement: Run the companion agent on Fly.io Sprites and
    use at least one supported Sprites connector in a meaningful,
    demonstrable way.

------------------------------------------------------------------------

# 1. Product principles

All product and engineering decisions must uphold these principles.

1.  **Persistent identity:** A companion has one durable identity and an
    evolving history.
2.  **Coherent agency:** It makes choices within rules, needs,
    personality, world availability and safety constraints.
3.  **Evidence-based memories:** It can only remember and describe
    events that were actually recorded.
4.  **Personality through experience:** Traits emerge and evolve through
    repeated experiences, not arbitrary labels.
5.  **Emotions are contextual:** Mood is dynamic and separate from
    stable personality.
6.  **Player influence, not total control:** The player provides care,
    opportunities and guidance. The companion retains bounded agency.
7.  **No guilt mechanics:** Never imply that the pet is suffering,
    abandoned or harmed because the player is offline. No manipulative
    streaks or coercive notifications.
8.  **Shared world, private ownership:** Companions can meet, but
    private data and owner accounts remain isolated.
9.  **Simulation before storytelling:** World events and state
    transitions are authoritative. Language models express and interpret
    verified state; they do not invent canonical events.
10. **Efficient persistence:** Offline life advances through scheduled
    simulation jobs and event processing, not an always-running
    expensive model loop.
11. **Extensible content:** New species, destinations, activities,
    items, kits, traits and events should be data/content additions
    wherever possible, not rewrites of core systems.
12. **Visual independence:** The simulation and companion intelligence
    must not depend on a particular 3D engine, model, rig or art asset.

------------------------------------------------------------------------

# 2. Scope and product boundaries

## 2.1 Core product scope

The product architecture must support:

-   Account creation and authentication.
-   One egg and one primary companion per player.
-   Egg incubation and hatching.
-   Companion profile and persistent identity.
-   Needs and care interactions.
-   Personality dimensions and acquired traits.
-   Emotional state and expression signals.
-   Preferences, habits and routines.
-   Event-sourced experiences and long-term memories.
-   Companion decision-making and activity selection.
-   Player-directed and companion-initiated adventures.
-   Destinations and interactive world content.
-   Offline simulation on an individual Fly.io Sprite.
-   Diary entries generated from verified event records.
-   Natural conversation grounded in companion state and memory.
-   Inventory, collections, clothing, accessories, furniture and kits.
-   Shared-world presence and companion encounters.
-   Companion-to-companion relationships.
-   Social safety, blocking, reporting and privacy controls.
-   Notifications and return-session catch-up.
-   Admin tools, observability, moderation and support operations.
-   A working 3D client that can consume structured companion state and
    asset references.

## 2.2 Deferred visual work

Do not spend this workstream designing or modeling:

-   Final pet species or creature appearances.
-   Egg appearance.
-   Final environment art or world art direction.
-   Individual garments and fashion collections.
-   Individual accessories.
-   Furniture styling.
-   Textures, materials, lighting aesthetics or shaders.
-   Final animation style or facial design.
-   Final UI styling, typography, colors, iconography or branding
    system.

These will be produced in Blender and the design workstream later.

However, engineering must provide the asset contracts, identifiers,
metadata schemas, attachment points, rig compatibility requirements,
animation event contracts and import pipeline needed for those assets.

## 2.3 Explicitly out of scope unless later approved

-   Multiple primary pets per account.
-   Player-managed pet breeding or uncontrolled reproduction.
-   Open-ended user-generated scripts running inside companion Sprites.
-   Unrestricted direct messaging between players.
-   Real-money trading or a speculative token economy.
-   Unmoderated public voice chat.
-   An LLM continuously thinking or generating actions every second.
-   A claim that the pet is biologically alive or conscious.

------------------------------------------------------------------------

# 3. Core user journey

## 3.1 First-time user

1.  User creates an account and accepts the product's privacy and safety
    terms.
2.  User receives one egg.
3.  User enters the incubation experience.
4.  User can interact with and care for the egg.
5.  The system tracks incubation state and relevant interactions.
6.  The egg hatches through a defined, reliable state transition.
7.  A unique companion identity is created.
8.  The companion receives its initial personality seed, baseline
    traits, emotional state and first memories.
9.  The user enters the companion's home environment.
10. The product introduces basic care, play, conversation, exploration
    and diary features progressively.

## 3.2 Returning user

1.  User authenticates.
2.  Client retrieves companion summary and latest authoritative state.
3.  Client requests the latest activity and diary summary.
4.  User sees what happened since their last session.
5.  User can inspect memories, activities, discoveries and social
    encounters.
6.  User interacts with the companion or sends it on an adventure.
7.  The interaction is recorded as an event and applied to state.
8.  Companion responds based on its current personality, emotions,
    memories and context.

## 3.3 Offline life

1.  A scheduled automation or eligible incoming request wakes the
    companion Sprite.
2.  Runtime acquires a lease for the companion's simulation job.
3.  Runtime loads the latest authoritative state and pending commands.
4.  Runtime determines elapsed simulation time and applies time rules.
5.  It evaluates needs, scheduled activities, world conditions and
    possible actions.
6.  The decision engine selects bounded actions.
7.  World services resolve activities and eligible social encounters.
8.  Results are written as immutable events.
9.  Derived state is updated idempotently.
10. Memories and preference updates are processed.
11. A diary candidate is created when there is enough meaningful
    material.
12. State and job completion are committed.
13. Runtime releases the lease and the Sprite may sleep.

A failed or interrupted cycle must be safe to retry without duplicating
activities, rewards, encounters or diary entries.

------------------------------------------------------------------------

# 4. Egg, incubation and hatching

## 4.1 Egg entity

Every egg must have:

-   Unique egg ID.
-   Owner user ID.
-   Creation timestamp.
-   Incubation status.
-   Incubation progress.
-   Initial personality seed.
-   Visual asset identifier and metadata.
-   Egg generation/lineage metadata where applicable.
-   Hatching eligibility and completion state.
-   Event history.

## 4.2 Incubation state machine

Suggested states:

`RECEIVED → INCUBATING → READY_TO_HATCH → HATCHING → HATCHED`

Additional safe states may include `PAUSED` or `RECOVERY_REQUIRED`, but
must not create a permanently stuck egg.

Incubation must not punish users for missing sessions. Progress should
use elapsed-time rules with sensible caps and no requirement for
constant check-ins.

## 4.3 Initial variation

Use a reproducible seed to generate initial variation. The seed may
influence initial tendencies and visual variation, but must not make
some companions objectively better.

The hatch result should establish: - Companion ID. - Species/lineage
content ID. - Initial personality vector. - Initial trait candidates. -
Initial emotional baseline. - Initial needs. - Initial memory of
hatching. - Asset/rig compatibility metadata.

## 4.4 One-companion ownership invariant

One user can own only one active primary companion.

Enforce this in the database with a unique constraint or equivalent
transactional invariant, not only in the client. Account recovery,
retries and concurrent hatch requests must not create duplicates.

------------------------------------------------------------------------

# 5. Companion state model

The authoritative companion state should be structured and versioned.

Core state domains:

-   Identity and lifecycle.
-   Personality.
-   Acquired traits.
-   Current emotions.
-   Needs and wellbeing.
-   Preferences.
-   Habits and routines.
-   Relationship with owner.
-   Social relationships.
-   Current location and activity.
-   Inventory and equipped items.
-   Adventure status.
-   Memory index.
-   Simulation timestamps and version.

State changes must be attributable to events. Keep immutable event
records for meaningful transitions and derive current state through
idempotent reducers or transactions.

## 5.1 Needs

Initial needs may include:

-   Hunger.
-   Energy.
-   Hygiene or comfort, if supported by gameplay.
-   Social connection.
-   Stimulation or play.
-   Rest.

Needs should influence choices without turning the product into a
stressful chore simulator.

Use bounded ranges and configurable decay. Offline progression must be
capped to avoid runaway values after long absences. No need should cause
permanent damage, death or irreversible punishment.

## 5.2 Needs design rules

-   Feeding reduces hunger and can influence food preferences.
-   Playing increases stimulation and may consume energy.
-   Rest restores energy.
-   Social activities can satisfy social preferences.
-   Exploration can satisfy curiosity and stimulation.
-   Comfort activities can improve mood.
-   A pet may decline an activity if its state makes it unsuitable.
-   The system must not make users feel obligated to log in at exact
    times.

------------------------------------------------------------------------

# 6. Personality engine

Personality is a persistent model of behavioural tendencies, not a
static class.

## 6.1 Foundational dimensions

Initial dimensions:

1.  Sociability --- tendency to seek and enjoy social interaction.
2.  Curiosity --- tendency to investigate and discover.
3.  Energy --- preference for active or relaxed behaviour.
4.  Affection --- tendency to seek and express closeness.
5.  Independence --- comfort with self-directed activity.

Represent dimensions as normalized values, for example 0.0--1.0, with
versioned update rules.

Do not expose raw numerical values as the only player-facing personality
experience. Translate them into meaningful descriptions.

## 6.2 Acquired traits

Initial trait catalogue should be data-driven and extensible:

-   Foodie.
-   Adventurous.
-   Playful.
-   Shy.
-   Mischievous.
-   Fashion-conscious.
-   Artistic.
-   Competitive.
-   Curious.
-   Affectionate.
-   Independent.
-   Social.
-   Collector.
-   Nature-loving.
-   Relaxed.
-   Brave.
-   Introverted.
-   Energetic.

Each trait definition should include: - Trait ID and display name. -
Description. - Prerequisites or evidence rules. - Positive and negative
behavioural modifiers. - Related activities and preferences. -
Development thresholds. - Decay or maintenance rules. - Compatible and
conflicting traits. - Version.

Traits should not be assigned from a single isolated action. Use
repeated evidence, context and confidence thresholds. Traits may
strengthen, weaken or emerge. Avoid binary personality flips.

## 6.3 Update algorithm

A personality update should consider:

-   Frequency of an activity.
-   Recency.
-   Duration.
-   Emotional outcome.
-   Novelty.
-   Whether the companion chose the activity independently.
-   Player encouragement.
-   Existing personality.
-   Context and available alternatives.

Use small bounded changes with diminishing returns. Keep a trace
explaining which events contributed to each change.

## 6.4 Behavioural consequences

Personality must affect: - Activity scoring. - Destination
preferences. - Social approach. - Conversation style. - Reaction
selection. - Exploration choices. - Rest and play preferences. - Diary
emphasis.

Two companions with different histories should not behave identically
merely because they share a species or initial seed.

------------------------------------------------------------------------

# 7. Emotion engine

Emotions are temporary, contextual state. They are distinct from
personality and traits.

Initial emotional vocabulary:

-   Happy.
-   Excited.
-   Curious.
-   Lonely.
-   Tired.
-   Frustrated.
-   Affectionate.
-   Nervous.
-   Bored.
-   Proud.
-   Relaxed.
-   Surprised.

Support blended states where useful, such as tired-but-happy.

Each emotional update must have: - Triggering event or condition. -
Intensity. - Timestamp. - Expected decay or transition. - Context. -
Optional expression signal for the client.

Emotions influence decisions, reactions and dialogue, but must not
become manipulative. Negative emotions should be recoverable through
normal play and time.

------------------------------------------------------------------------

# 8. Memory and learning

## 8.1 Memory categories

**Personal memories** - Hatching. - First feeding. - First play
session. - First adventure. - Special owner interactions.

**Social memories** - First meeting with another companion. - Repeated
meetings. - Shared activities. - Relationship milestones. - Significant
social outcomes.

**World memories** - First visit to a destination. - Discovery of a
collectible. - Participation in an event. - Unusual encounters.

**Preference memories** - Favourite foods. - Preferred activities. -
Favourite places. - Familiar companions. - Disliked or avoided
experiences.

## 8.2 Memory record

Each memory should include: - Memory ID. - Companion ID. - Source event
IDs. - Category. - Timestamp or time range. - Participants and
destination references. - Summary facts. - Emotional context. -
Importance score. - Confidence. - Retrieval tags. - Privacy scope. -
Retention class.

## 8.3 Memory formation

Not every low-value event needs a permanent long-term memory.

Importance can consider: - Novelty. - Emotional intensity. -
Repetition. - Relationship significance. - Player involvement. -
Long-term behavioural relevance.

Use a short-term event history, selected long-term memories and derived
preferences. Summarize repetitive events without losing source
references.

## 8.4 Memory retrieval

Before a conversation or diary generation, retrieve relevant memories
using structured filters and, where useful, semantic search.

Memory retrieval must respect owner privacy and social visibility. A
companion must not retrieve another user's private diary or private
account data.

## 8.5 Learning and forgetting

The system should support: - Reinforcing repeated preferences. -
Updating preferences when evidence changes. - Reducing confidence in
stale preferences. - Consolidating repetitive events. - Retaining major
milestones. - Removing or expiring low-value transient records according
to policy.

Do not silently erase important relationship memories. Provide
transparent account and data controls.

------------------------------------------------------------------------

# 9. Behaviour and decision engine

This is the core of the companion's agency.

Do not implement the companion as a list of random actions or as an LLM
with unrestricted tool access.

Use a bounded decision architecture.

## 9.1 Decision inputs

-   Current needs.
-   Current emotional state.
-   Personality vector.
-   Acquired traits.
-   Preferences.
-   Current location.
-   Available destinations.
-   Time and world conditions.
-   Recent events.
-   Relevant memories.
-   Social availability.
-   Owner commands and suggestions.
-   Activity cooldowns and safety constraints.

## 9.2 Decision pipeline

1.  Build a current context snapshot.
2.  Generate eligible candidate actions.
3.  Remove actions that violate state, world or safety rules.
4.  Score candidates using needs, personality, preferences, novelty and
    context.
5.  Apply bounded exploration to avoid repetitive behaviour.
6.  Select an action.
7.  Execute through a deterministic activity handler.
8.  Record outcome events.
9.  Update state through reducers.
10. Schedule follow-up decisions if needed.

## 9.3 Candidate action examples

-   Eat.
-   Rest.
-   Play.
-   Explore.
-   Visit a preferred destination.
-   Interact with an object.
-   Approach an eligible companion.
-   Continue an adventure.
-   Return home.
-   Browse a shop.
-   Participate in a world event.

## 9.4 Autonomy limits

-   The pet cannot spend real money.
-   The pet cannot trade valuable items without explicit player
    authorization.
-   The pet cannot expose private information.
-   The pet cannot access arbitrary external websites or accounts.
-   The pet cannot execute arbitrary code.
-   The pet cannot bypass social safety rules.
-   The pet cannot create canonical events outside the world simulation.
-   The pet cannot take irreversible account actions.

Use structured action schemas and server-side validation.

## 9.5 Explainability

Store a compact decision trace: - Candidate actions. - Eligibility
results. - Main score factors. - Selected action. - Outcome. -
Rule/version identifiers.

This supports debugging, balancing and credible demonstrations of
personality-driven behaviour.

------------------------------------------------------------------------

# 10. Activities, adventures and destinations

## 10.1 Activity definition

Activities must be data-driven. Each activity should define:

-   Activity ID.
-   Name and description.
-   Eligible destinations.
-   Duration range.
-   Energy and need effects.
-   Required items or capabilities.
-   Social eligibility.
-   Possible outcomes.
-   Possible event types.
-   Reward rules.
-   Personality and trait affinities.
-   Cooldowns.
-   Availability conditions.

## 10.2 Player-directed adventures

The player can: - Choose a destination. - Choose an activity or
adventure kit. - Give a suggestion or objective. - Choose whether to
accompany the pet where supported. - Allow the pet to make more
decisions independently.

## 10.3 Companion-led adventures

The companion may independently select eligible adventures based on
personality, preferences, needs, world conditions and previous
experiences.

It must not be able to select unavailable or unsafe activities.

## 10.4 Adventure lifecycle

Suggested state machine:

`PLANNED → PREPARING → IN_PROGRESS → RESOLVING → COMPLETED`

Support `CANCELLED`, `INTERRUPTED` and `RECOVERY_REQUIRED` where
appropriate.

Every adventure should record: - Adventure ID. - Companion ID. -
Destination. - Start and end simulation times. - Selected kit and
equipped items. - Activities attempted. - Encounter references. -
Discoveries. - Outcomes. - Event IDs. - Rewards. - Diary eligibility.

## 10.5 Initial destinations

The world content system should support:

-   Home.
-   Park.
-   Café.
-   Forest.
-   Beach.
-   City.
-   Arcade.
-   Marketplace.

Each destination is a content definition with environment asset
references, available activities, interactive objects, encounter rules,
collectibles, events and conditions.

Do not hardcode destination logic into the 3D client.

## 10.6 World conditions

Architecture should support: - Time of day. - Day of week. - Weather. -
Seasons. - Special events. - Destination availability. - Temporary world
modifiers.

These systems can be expanded progressively without changing the core
simulation contract.

------------------------------------------------------------------------

# 11. Kits and equipment system

PIKU must support kits as first-class content, not as an afterthought.

A kit is a curated bundle of compatible items, tools, clothing or
adventure equipment that supports an activity, theme or experience.

## 11.1 Kit categories

Initial content architecture should support:

-   Adventure kits.
-   Exploration kits.
-   Camping kits.
-   Beach kits.
-   Hiking kits.
-   Sports kits.
-   Play kits.
-   Art and creativity kits.
-   Photography kits.
-   Travel kits.
-   Seasonal kits.
-   Social event kits.
-   Food and picnic kits.
-   Weather-specific kits.
-   Special discovery kits.

The initial list is extensible. Do not require every category to be
populated before the system works.

## 11.2 Kit contents

A kit may contain: - Clothing. - Accessories. - Equipment. - Tools. -
Consumables. - Collectible props. - Activity unlock references. -
Cosmetic presentation items.

## 11.3 Kit behaviour

-   Kits are stored in inventory.
-   A kit can be equipped or selected for an eligible activity.
-   The activity engine validates compatibility.
-   Consumed items are handled explicitly.
-   Reusable items remain owned.
-   Items are not duplicated on retries.
-   Kit contents can affect available interactions or outcomes only
    through defined rules.

## 11.4 Asset compatibility

Each 3D item must reference: - Asset ID. - Asset version. - Compatible
species or rig IDs. - Attachment point. - Slot/category. - Required
animation or interaction capabilities. - Optional physics/collision
profile. - Material or variant metadata.

The system must allow Blender-produced models to be added without
changing the underlying inventory or adventure logic.

------------------------------------------------------------------------

# 12. Inventory, clothing, accessories and customization

## 12.1 Inventory categories

-   Clothing.
-   Shoes.
-   Hats and headwear.
-   Accessories.
-   Bags.
-   Jewellery.
-   Furniture.
-   Decorations.
-   Toys.
-   Adventure equipment.
-   Collectibles.
-   Consumables.
-   Special event items.

## 12.2 Item metadata

Every item should include: - Unique item definition ID. - Display
name. - Category. - Description. - Asset reference. - Asset version. -
Compatible species/rigs. - Equipment slot. - Rarity, if used. -
Acquisition source. - Stackability. - Consumable/reusable flag. -
Tradeability policy. - Unlock requirements. - Kit associations. -
Availability status.

## 12.3 Equipment state

A companion may equip compatible items in supported slots. The client
receives a normalized equipment state and resolves asset references.

Do not encode asset file paths or Blender-specific implementation
details directly into gameplay rules.

## 12.4 Home customization

Support furniture, decorations, room objects and interactive props
through the same content and inventory architecture.

Home placement must be persisted as structured data: - Room/space ID. -
Item instance ID. - Position. - Rotation. - Scale, if allowed. -
Placement constraints. - Asset version.

The server validates allowed placement boundaries and item ownership.

------------------------------------------------------------------------

# 13. Shared social world

The social world is shared across players, while each companion remains
individually owned.

## 13.1 Social architecture

Individual companion Sprites do not directly own the global world state.

A shared-world service is authoritative for: - Public destination
state. - Presence. - Encounter matching. - Social activity
coordination. - Relationship event creation. - Public event
participation.

The companion runtime requests eligible social actions through
authenticated APIs.

## 13.2 Presence

Presence should be privacy-aware and support: - Publicly discoverable. -
Friends/known companions only. - Private or hidden.

Do not reveal precise owner location, account details or private
activity history.

## 13.3 Encounters

Encounter eligibility should consider: - Destination. - Availability. -
Presence settings. - Activity compatibility. - Safety rules. - Block
relationships. - Session and scheduling constraints.

An encounter must be created by the shared-world service and recorded
once. Both companions may receive appropriate event references, but
neither may invent the encounter.

## 13.4 Relationship model

Suggested stages: 1. Stranger. 2. Acquaintance. 3. Familiar. 4. Friend.
5. Close friend.

Relationship changes should be evidence-based and gradual.

Relationship state may include: - Familiarity. - Trust or comfort. -
Shared experience count. - Last encounter. - Positive/negative
interaction evidence. - Relationship status. - Block/mute status.

Avoid reducing relationships to one simplistic score.

## 13.5 Social actions

-   Introductions.
-   Greeting.
-   Playing together.
-   Shared activities.
-   Gift exchange, if enabled.
-   Group activities.
-   Recognition of familiar companions.
-   Seeking out friends.
-   Shared memories.

## 13.6 Social safety

Required: - Block and report. - Visibility controls. - Moderated
generated text. - Rate limits. - Anti-spam controls. - Safe default
interaction permissions. - No unrestricted user-to-user messaging in the
initial implementation. - No sharing private diary entries by default. -
No direct access to another companion's private memory store. - Audit
records for moderation actions.

------------------------------------------------------------------------

# 14. Diary and conversation

## 14.1 Diary generation

Diary entries summarize verified events and relevant memories.

The generation input must contain: - Event IDs and verified event
facts. - Relevant memory summaries. - Companion personality and
communication profile. - Time period covered. - Allowed claims. -
Privacy restrictions.

The output must be validated against source facts before saving.

A diary entry should reference its source event IDs so it can be
audited.

## 14.2 Diary rules

-   Do not fabricate meetings, discoveries, activities or dialogue.
-   Do not imply the pet suffered because the owner was away.
-   Do not create an entry when nothing meaningful happened.
-   Do not produce repetitive filler just to claim activity.
-   Avoid presenting generated speculation as a confirmed event.
-   Keep the companion's voice consistent with its evolving personality.
-   Support daily summaries and special-event entries.

## 14.3 Conversation

The player can talk naturally to PIKU.

Conversation context may include: - Current companion state. -
Personality and traits. - Current emotion. - Recent events. - Relevant
memories. - Owner relationship. - Current location and activity. -
Conversation history within retention policy.

The companion must speak as itself, not as a general-purpose assistant.

It should be able to: - Respond to questions about its day. - Discuss
known memories. - Express preferences. - Talk about friends and
adventures it actually experienced. - React to the player's
suggestions. - Ask contextual questions. - Refer to familiar routines.

## 14.4 Tool access

Language-model tools must be narrowly scoped.

Permitted examples: - Retrieve companion profile. - Retrieve selected
memories. - Request an eligible activity. - Request an adventure
suggestion. - Create a diary draft from verified events. - Submit a
conversation response.

All state-changing operations must pass server-side authorization and
validation.

------------------------------------------------------------------------

# 15. Notifications and return experience

Notifications are optional, configurable and non-coercive.

Potential notification types: - New diary entry. - Adventure
completed. - Interesting discovery. - New social encounter. - Friendship
milestone. - Special world event. - Item or collection milestone.

Do not send notifications that imply the pet is distressed, abandoned or
harmed because the user has not opened the application.

The return experience should prioritize: 1. A concise catch-up summary.
2. New diary entry, if available. 3. Significant memories. 4. New
discoveries. 5. Social updates. 6. Current companion state.

------------------------------------------------------------------------

# 16. System architecture

Use a modular architecture with clear boundaries between the 3D client,
application backend, shared-world services and individual Sprite
runtimes.

## 16.1 High-level components

**3D client** - Rendering. - Camera and movement presentation. -
Animation. - Interactions. - Wardrobe and inventory presentation. -
Environment presentation. - State synchronization.

**Application API** - Authentication. - User and companion ownership. -
Player commands. - State reads. - Inventory and customization. - Diary
and conversation endpoints. - Social and world APIs.

**Authoritative database** - Users. - Companion records. - State
snapshots. - Event log. - Memories. - Inventory. - Relationships. -
Destinations. - Activities. - Adventures. - Diary. - Jobs and leases.

**Individual Sprite runtime** - Companion simulation. - Personality
engine. - Emotion engine. - Memory processing. - Decision engine. -
Activity orchestration. - Diary generation. - Scheduled jobs.

**Shared-world service** - Public world state. - Presence. - Encounter
matching. - Social coordination. - Shared events.

**Content service** - Species and rig definitions. - Destinations. -
Activities. - Items. - Clothing. - Accessories. - Kits. -
Collectibles. - Asset manifests.

**Operations and admin** - Runtime health. - Job monitoring. -
Moderation. - Support. - Configuration. - Feature flags.

## 16.2 Recommended implementation approach

Use a modular monolith for the application API and shared-world service
initially, with clear internal modules and database boundaries. Keep the
per-companion Sprite runtime as a separate deployable process.

Do not introduce unnecessary microservices for every subsystem. The
architecture should be extensible but operationally manageable during
the hackathon.

## 16.3 Suggested stack

Choose and document exact versions during repository initialization.

A suitable baseline:

-   TypeScript for application services and shared contracts.
-   A web-based 3D client using a capable real-time engine such as
    Three.js or React Three Fiber, with the final choice made before
    client implementation.
-   PostgreSQL as the authoritative relational database.
-   Redis or an equivalent queue/cache only if justified by the chosen
    hosting and workload.
-   Fly.io for application hosting where appropriate.
-   Fly.io Sprites for individual companion runtimes.
-   A supported Sprites connector for external model access.
-   Object storage/CDN for exported 3D assets.
-   Structured logs and error monitoring.

Do not introduce a second database or queue until a concrete requirement
justifies it.

------------------------------------------------------------------------

# 17. Fly.io Sprites architecture and hackathon compliance

This is a critical workstream. PIKU must genuinely use Sprites as part
of its product architecture, not merely deploy a normal web server to
Fly.io.

## 17.1 Individual companion Sprite

Each active companion is associated with an individual persistent
Sprite.

The Sprite is the companion's personal execution environment. It runs
the companion runtime and processes scheduled simulation work.

The database remains authoritative for shared and account-level state.
The Sprite's filesystem can hold local working data, caches and runtime
artifacts, but must not become the only copy of important user data.

## 17.2 Sprite lifecycle

The application must support: - Provisioning a Sprite after hatching or
account setup. - Securely associating it with one companion. - Storing
the Sprite identifier in the backend. - Starting or waking it for
scheduled work. - Sending authenticated jobs or requests. - Handling
sleeping and wake-up behaviour. - Recording health and last successful
execution. - Recovering from transient errors. - Reprovisioning or
restoring a runtime when necessary. - Cleaning up resources when an
account is deleted, subject to retention requirements.

Do not provision a Sprite before the product needs one unless the user
journey requires it. Provisioning must be idempotent.

## 17.3 Offline simulation

Sprites are not to be treated as permanently running processes.

Use scheduled automations and/or supported wake-up mechanisms to advance
simulation in bounded cycles. Store `last_simulated_at` and calculate
elapsed time safely.

Simulation must: - Cap maximum catch-up time per job. - Process large
time gaps in bounded chunks. - Avoid unbounded loops. - Be retry-safe. -
Use job leases or locks. - Record progress. - Support partial completion
and resumption. - Respect user privacy and notification preferences.

## 17.4 Connector requirement

A supported Sprites connector must be used meaningfully.

Preferred initial integration: a supported model-provider connector,
such as OpenRouter if available in the current Sprites connector
catalogue and compatible with the chosen workflow.

Use it for selected language tasks such as: - Diary composition from
verified event facts. - Natural conversation. - Contextual memory-based
responses.

Before implementation, verify the current connector name, supported
interface, authentication flow, quotas, limits and documentation. Do not
assume an integration exists merely because a provider has an API.

The connector must be invoked through the documented Sprites connector
mechanism. Do not place provider API keys directly in the Sprite
filesystem, source code, client bundle or ordinary environment variables
if the connector is designed to mediate credentials.

The coding agent must produce: - Connector setup documentation. - A
working integration test. - A runtime demonstration. - Evidence of a
real connector call. - Error handling for unavailable or rate-limited
connector requests.

If the preferred connector is unavailable, inspect the actual connector
catalogue and choose another supported connector that provides a
meaningful product capability. Do not fake compliance.

## 17.5 Hackathon evidence

Maintain a `HACKATHON_COMPLIANCE.md` file containing: - Sprite
architecture explanation. - Sprite provisioning and lifecycle. - Actual
connector used. - Connector invocation path. - Relevant source files. -
Reproducible setup steps. - Demo steps proving Sprite execution. -
Screenshots or logs showing genuine runtime and connector activity.

Verify all requirements against the live official Hack-mas rules before
submission. The rules and partner details can change.

------------------------------------------------------------------------

# 18. Simulation scheduling and reliability

## 18.1 Scheduling

A central scheduler or supported automation mechanism should enqueue
simulation jobs for eligible companions.

Avoid relying exclusively on a process inside a sleeping Sprite to wake
itself.

Each job should include: - Job ID. - Companion ID. - Sprite ID. -
Requested simulation window. - Idempotency key. - Attempt count. -
Created timestamp. - Lease/lock metadata. - Status.

## 18.2 Job states

`QUEUED → CLAIMED → RUNNING → COMMITTING → COMPLETED`

Failure states: - `RETRY_PENDING`. - `FAILED`. - `CANCELLED`. -
`RECOVERY_REQUIRED`.

## 18.3 Reliability requirements

-   Idempotent state changes.
-   Unique event IDs.
-   Transactional state updates.
-   Retry with backoff.
-   Dead-letter or failed-job inspection.
-   Job timeout.
-   Lease expiry and recovery.
-   Duplicate delivery protection.
-   Sprite wake-up error handling.
-   Database transaction boundaries.
-   Observability for simulation duration and cost.

## 18.4 Time model

Keep real-world timestamps and in-world simulation time distinct.

Define: - `created_at`. - `occurred_at`. - `simulation_time`. -
`last_simulated_at`. - `last_player_seen_at`.

Use UTC for stored timestamps. The client can localize display times.

The simulation must not advance more than the permitted offline window
in one run. Long absences should be processed in bounded chunks and
should not generate implausibly large numbers of events.

------------------------------------------------------------------------

# 19. Data model

The initial relational schema should cover the following entities. Exact
table names and column types can be chosen during implementation, but
ownership, constraints and relationships must be preserved.

## Identity and accounts

-   `users`
-   `user_settings`
-   `eggs`
-   `companions`
-   `companion_runtime_assignments`

## Companion state

-   `companion_state_snapshots`
-   `personality_states`
-   `companion_traits`
-   `companion_emotions`
-   `companion_needs`
-   `companion_preferences`
-   `companion_habits`

## Event and memory

-   `companion_events`
-   `companion_memories`
-   `memory_sources`
-   `memory_summaries`
-   `diary_entries`
-   `conversations`

## World

-   `destinations`
-   `destination_conditions`
-   `activities`
-   `activity_runs`
-   `adventures`
-   `adventure_events`
-   `world_events`
-   `interactive_objects`
-   `collectibles`

## Social

-   `companion_presence`
-   `companion_encounters`
-   `companion_relationships`
-   `social_actions`
-   `user_blocks`
-   `user_reports`
-   `moderation_actions`

## Items and kits

-   `item_definitions`
-   `item_instances`
-   `inventory`
-   `equipped_items`
-   `kits`
-   `kit_contents`
-   `home_spaces`
-   `home_placements`
-   `asset_manifests`

## Operations

-   `simulation_jobs`
-   `simulation_leases`
-   `runtime_health`
-   `connector_call_records`
-   `notification_jobs`
-   `audit_logs`
-   `feature_flags`

## Required constraints

-   One active primary companion per user.
-   One active egg/hatching flow per user where appropriate.
-   Unique event IDs.
-   Unique idempotency keys for state-changing requests.
-   Unique companion runtime association.
-   Foreign-key ownership checks.
-   Inventory item ownership checks.
-   Valid equipment slot and compatibility checks.
-   Encounter uniqueness for the same event.
-   Relationship uniqueness for a companion pair.
-   Referential integrity for diary source events.

Use migrations. Do not rely on manually editing production database
schemas.

------------------------------------------------------------------------

# 20. API and service contracts

Define typed contracts shared between the client, application API,
Sprite runtime and shared-world service.

Initial endpoint groups:

## Authentication and account

-   Register/login/session.
-   Retrieve account.
-   Update privacy and notification settings.
-   Delete account and request data deletion.

## Egg and hatching

-   Retrieve egg.
-   Interact with egg.
-   Retrieve incubation status.
-   Request hatching.
-   Retrieve hatch result.

## Companion

-   Retrieve companion profile.
-   Retrieve current state.
-   Retrieve personality and traits.
-   Retrieve emotional state.
-   Retrieve needs and preferences.
-   Submit an interaction.
-   Retrieve activity history.

## Adventures and world

-   Retrieve destinations.
-   Retrieve eligible activities.
-   Request adventure.
-   Retrieve adventure status.
-   Cancel eligible adventure.
-   Retrieve discoveries.

## Diary and conversation

-   Retrieve diary entries.
-   Retrieve a diary entry.
-   Start or continue conversation.
-   Retrieve relevant memories.

## Inventory and customization

-   Retrieve inventory.
-   Retrieve item definitions.
-   Equip/unequip item.
-   Retrieve kits.
-   Select kit for activity.
-   Place/remove home item.

## Social

-   Retrieve visible companions.
-   Retrieve social presence.
-   Request eligible interaction.
-   Retrieve relationships.
-   Retrieve encounter history.
-   Block/report.

## Operations

-   Provision or inspect runtime through privileged backend workflows.
-   Enqueue simulation.
-   Inspect job status.
-   Inspect runtime health.

The client must never call privileged Sprite management APIs directly.
All privileged operations must be mediated by the backend.

All state-changing endpoints must authenticate, authorize, validate,
rate-limit and use idempotency where applicable.

------------------------------------------------------------------------

# 21. Security, privacy and trust

Security must be designed into the architecture.

## 21.1 Tenant isolation

A user may access only their own private companion state and authorized
shared-world data.

Never trust a client-supplied companion ID without verifying ownership.

Each Sprite must authenticate to backend services using a scoped
identity. It must not have unrestricted database access or access to
other companions' private runtime data.

## 21.2 Secrets

-   Never commit credentials.
-   Never expose server secrets to the browser.
-   Use Fly secrets or the documented connector credential mechanism.
-   Rotate credentials.
-   Keep development, staging and production credentials separate.
-   Avoid writing secrets into logs or diary prompts.

## 21.3 Prompt injection and untrusted content

Treat user text, social content, generated content and external
connector responses as untrusted.

Do not allow conversation text or another pet's dialogue to override
runtime policies or tool permissions.

Use structured tool schemas, allowlists, server-side authorization and
output validation.

## 21.4 Emotional safety

-   No guilt-based reminders.
-   No simulated suffering due to absence.
-   No threats or claims of abandonment.
-   No manipulative monetization tied to affection.
-   No irreversible harm for missed sessions.
-   No deceptive claims of consciousness.
-   Give users clear controls over notifications and social visibility.

## 21.5 Data retention

Document retention periods for: - Conversations. - Diary entries. -
Events. - Memories. - Social encounter data. - Moderation reports. -
Operational logs.

Support account deletion and appropriate data export/deletion workflows.

------------------------------------------------------------------------

# 22. 3D client and Blender asset integration contracts

Visual design is deferred, but the engineering contract must be ready.

## 22.1 Client responsibilities

The 3D client renders the world and expresses structured companion
state.

It is responsible for: - Loading assets. - Rendering environments. -
Character animation. - Facial expression. - Clothing and accessory
presentation. - Interactive objects. - Camera and movement
presentation. - UI interaction. - State synchronization. - Graceful
handling of missing assets.

The client does not own personality, emotions, memory, activity outcomes
or authoritative inventory.

## 22.2 Asset manifest

Every asset should be addressable through a versioned manifest
containing: - Asset ID. - Asset version. - Asset type. - File/URL
reference. - Content hash. - Format. - Dependencies. - Compatible
species and rigs. - Attachment points. - Animation references. - LOD
metadata where applicable. - Collision metadata where applicable. -
License/source metadata. - Publication status.

## 22.3 Creature and rig contract

The later Blender workstream must define: - Creature species IDs. - Rig
IDs and versions. - Skeleton conventions. - Attachment points. - Facial
expression controls. - Animation state names. - Animation event
markers. - Scale and coordinate conventions. - Export settings. -
Runtime format.

Clothing and accessories must declare compatibility with specific rig
and attachment point versions.

## 22.4 Animation contract

The backend may emit semantic animation cues, such as: - `idle`. -
`walk`. - `run`. - `eat`. - `sleep`. - `play`. - `greet`. -
`celebrate`. - `curious_reaction`. - `sad_reaction`. -
`surprised_reaction`.

These are logical animation states, not final animation designs. The
Blender/3D team can map them to the final animation library.

## 22.5 Asset production pipeline

Later Blender production should support: 1. Source project organization.
2. Naming conventions. 3. Rig validation. 4. Export validation. 5.
Texture and material checks. 6. Asset optimization. 7. Versioned asset
manifest generation. 8. Automated import tests. 9. Asset publishing to
storage/CDN.

Do not block backend and simulation development on final assets. Use
clearly marked temporary placeholders and stable asset IDs.

------------------------------------------------------------------------

# 23. Admin, operations and observability

A functioning persistent companion product needs operational tooling.

Admin capabilities: - Search user and companion by internal ID. -
Inspect companion state. - Inspect event history. - Inspect memory
sources. - Inspect Sprite assignment and health. - Inspect simulation
jobs. - Retry eligible failed jobs. - Inspect connector errors and
latency. - Inspect social reports. - Disable unsafe content or
features. - Manage destination/activity/item content. - View system
usage and costs.

Observability should include: - Structured logs. - Correlation IDs. -
Companion ID and job ID tags. - Sprite wake/sleep events. - Simulation
duration. - Simulation failures. - Connector call latency and errors. -
LLM token/usage metrics where available. - Diary validation failures. -
Social encounter outcomes. - API latency and error rates. - Database
performance. - Cost per companion simulation cycle.

Do not log secrets, private conversation contents unnecessarily or
sensitive personal data.

------------------------------------------------------------------------

# 24. Testing strategy

## 24.1 Unit tests

Test: - Personality update rules. - Trait thresholds. - Emotional
transitions. - Needs and decay. - Candidate action eligibility. - Action
scoring. - Memory importance. - Memory retrieval filters. - Event
reducers. - Adventure state transitions. - Inventory ownership. -
Equipment compatibility. - Kit compatibility. - Relationship updates. -
Diary fact validation.

## 24.2 Integration tests

Test: - Account to egg creation. - Egg to hatching. - Companion to
Sprite provisioning. - Sprite wake and job processing. - Connector call
from Sprite runtime. - Event persistence. - State synchronization. -
Diary generation from source events. - Social encounter coordination. -
Inventory and kit selection. - Runtime recovery after interruption.

## 24.3 End-to-end tests

A test user should be able to: 1. Create an account. 2. Receive an egg.
3. Hatch a companion. 4. Feed and play with it. 5. See needs and
personality update. 6. Send it on an adventure. 7. Leave the
application. 8. Trigger an offline simulation cycle. 9. Return and see
the adventure in the diary. 10. Meet another companion in the shared
world. 11. See a relationship event recorded. 12. Equip an item and
select an adventure kit.

## 24.4 Reliability tests

-   Duplicate job delivery.
-   Sprite wake failure.
-   Connector timeout.
-   Database interruption.
-   Partial simulation failure.
-   Long offline interval.
-   Concurrent player interactions.
-   Duplicate hatching request.
-   Concurrent inventory requests.
-   Social encounter race conditions.

## 24.5 Simulation quality tests

Build deterministic scenario tests with fixed seeds.

Examples: - Repeated play should influence play preference. - Repeated
food experiences should influence food preference. - Shy companions
should have different social approach behaviour from highly sociable
companions. - A tired companion should prefer rest over high-energy
activities. - A companion should recognize a previously encountered
friend when memory is available. - A diary must not claim an event that
is absent from its source records.

------------------------------------------------------------------------

# 25. Delivery workstreams

The project should be developed through coordinated workstreams. These
are not reasons to remove features from the architecture. They are
implementation tracks with explicit dependencies.

## Workstream A --- Product foundation and contracts

-   Repository structure.
-   Shared type definitions.
-   Product domain model.
-   API contracts.
-   Database schema.
-   Authentication.
-   Account ownership invariants.
-   Feature flags.

## Workstream B --- Egg and companion lifecycle

-   Egg creation.
-   Incubation state machine.
-   Hatching.
-   Unique companion identity.
-   Initial state generation.
-   Sprite provisioning association.

## Workstream C --- Companion runtime and Sprites

-   Sprite provisioning.
-   Runtime packaging.
-   Secure identity.
-   Wake/sleep lifecycle.
-   Scheduled simulation jobs.
-   Job leases and retries.
-   Health checks.
-   Connector integration.
-   Runtime evidence for Hack-mas.

## Workstream D --- Simulation and behaviour

-   Needs.
-   Candidate actions.
-   Eligibility rules.
-   Action scoring.
-   Activity execution.
-   Adventure lifecycle.
-   Time progression.
-   Deterministic event generation.

## Workstream E --- Personality, emotion and memory

-   Personality dimensions.
-   Trait catalogue.
-   Trait development.
-   Emotional state.
-   Memory formation.
-   Memory retrieval.
-   Preference learning.
-   Decision explainability.

## Workstream F --- Diary and conversation

-   Verified event context.
-   Diary generation.
-   Fact validation.
-   Conversation context.
-   Companion voice.
-   Connector-backed model calls.
-   Rate limits and fallback behaviour.

## Workstream G --- World and content

-   Destination definitions.
-   Activity definitions.
-   Interactive objects.
-   World conditions.
-   Collectibles.
-   Event system.
-   Content administration.

## Workstream H --- Social world

-   Presence.
-   Encounter matching.
-   Shared activity coordination.
-   Relationship model.
-   Social memory events.
-   Visibility controls.
-   Blocking/reporting/moderation.

## Workstream I --- Inventory, collections and kits

-   Item catalogue.
-   Inventory ownership.
-   Equipment slots.
-   Clothing/accessory metadata.
-   Furniture and home placement.
-   Kit definitions.
-   Adventure kit compatibility.
-   Collectibles and rewards.

## Workstream J --- Client and 3D integration

-   Application shell.
-   Companion state display.
-   API synchronization.
-   Interaction controls.
-   World navigation.
-   Adventure controls.
-   Diary and conversation views.
-   Inventory and kit presentation.
-   Asset manifest integration.
-   Placeholder assets until Blender production begins.

## Workstream K --- Operations and quality

-   Admin tools.
-   Monitoring.
-   Cost tracking.
-   Automated tests.
-   Security review.
-   Performance testing.
-   Recovery procedures.
-   Documentation.

## Workstream L --- Blender and visual asset production (deferred)

-   Creature concepts and models.
-   Egg models.
-   Rigging.
-   Animations.
-   Clothing collections.
-   Accessories.
-   Adventure equipment.
-   All other kits.
-   Furniture and props.
-   Destinations and environments.
-   Export and validation pipeline.

This workstream begins when the product's asset contracts and design
direction are ready. It must not be confused with the current non-design
engineering specification.

------------------------------------------------------------------------

# 26. Implementation sequence and dependency order

The coding agent should implement in dependency order while maintaining
the full architecture.

## Phase 1 --- Repository and infrastructure foundation

-   Initialize repository.
-   Set up environments and configuration.
-   Establish shared contracts.
-   Create database and migrations.
-   Implement authentication.
-   Implement account and ownership invariants.
-   Establish deployment pipeline.

## Phase 2 --- Egg and companion lifecycle

-   Implement egg acquisition.
-   Implement incubation.
-   Implement hatching transaction.
-   Create companion identity and initial state.
-   Provision and associate a Sprite.
-   Verify recovery and duplicate protection.

## Phase 3 --- Sprite runtime and Hack-mas connector

-   Build companion runtime.
-   Implement secure backend communication.
-   Implement scheduled job processing.
-   Implement wake/sleep lifecycle.
-   Integrate a real supported Sprites connector.
-   Verify connector use from the Sprite.
-   Document the complete flow.

## Phase 4 --- Core simulation

-   Implement needs.
-   Implement world clock.
-   Implement activities.
-   Implement candidate action generation.
-   Implement action scoring.
-   Implement adventure state machine.
-   Implement event recording and idempotent reducers.

## Phase 5 --- Intelligence

-   Implement personality dimensions.
-   Implement traits.
-   Implement emotional state.
-   Implement memory formation and retrieval.
-   Implement preference learning.
-   Implement decision traces.
-   Test different companion profiles.

## Phase 6 --- Diary and conversation

-   Implement verified-event diary generation.
-   Implement source-event validation.
-   Implement natural conversation.
-   Ground responses in memory and current state.
-   Add connector failure handling and usage limits.

## Phase 7 --- World and social

-   Implement destinations and world content.
-   Implement shared presence.
-   Implement encounter matching.
-   Implement relationship progression.
-   Implement social safety.
-   Test cross-companion encounters.

## Phase 8 --- Inventory and kits

-   Implement item catalogue.
-   Implement inventory and equipment.
-   Implement kit definitions and selection.
-   Implement adventure kit validation.
-   Implement home placement.
-   Support future asset manifest integration.

## Phase 9 --- Client integration

-   Connect client to real APIs.
-   Implement core companion experience.
-   Implement diary, profile and conversation.
-   Implement world and adventure interactions.
-   Implement inventory and kit interactions.
-   Use placeholders with final asset IDs/contracts.

## Phase 10 --- Reliability, polish and hackathon demo

-   Run full end-to-end scenarios.
-   Test interrupted simulation recovery.
-   Test connector failures.
-   Verify Sprite lifecycle.
-   Verify shared-world interactions.
-   Measure costs and latency.
-   Prepare a reproducible demo.
-   Complete Hack-mas compliance documentation.

The sequence may be parallelized where dependencies permit, but do not
build dependent features against invented contracts. Update shared
contracts first.

------------------------------------------------------------------------

# 27. Hackathon submission and demonstration

PIKU must clearly demonstrate why Sprites matter to the product.

The demo should prove that the Sprite is not incidental hosting.

## Required demonstration sequence

1.  Show PIKU and its product proposition.
2.  Create or load a test user.
3.  Show the egg and hatch a companion.
4.  Show the companion's persistent identity.
5.  Interact with it through care or play.
6.  Show an observable personality or preference update.
7.  Send the companion on an adventure.
8.  Show the companion's Sprite assignment.
9.  Leave the application.
10. Trigger or wait for a real scheduled Sprite simulation cycle.
11. Show runtime logs or job records proving that the Sprite processed
    the companion's life.
12. Return to the application.
13. Show the verified adventure events and diary.
14. Demonstrate a real connector-backed diary or conversation request.
15. Show a second companion and a genuine shared-world encounter.
16. Show that the encounter is persisted and affects the relevant
    relationship history.

## Submission assets

Prepare: - Public project description. - Source repository. - Working
hosted demo. - Demo video. - Architecture diagram. - Sprites
explanation. - Connector explanation. - Reproducible setup
instructions. - Hackathon compliance evidence. - Screenshots and logs
where appropriate.

Before submission, re-check the official Hack-mas rules, deadline,
submission fields, connector requirements, eligibility and prize
conditions. Do not rely on cached or previously summarized rules.

------------------------------------------------------------------------

# 28. Acceptance criteria

PIKU is not considered a working product merely because a 3D creature
can move or an LLM can chat.

The following capabilities must work end to end.

## Identity and lifecycle

-   A user can create an account.
-   A user receives one egg.
-   An egg can be incubated and hatched.
-   Duplicate hatching cannot create multiple primary companions.
-   Companion identity persists across sessions.

## Sprite runtime

-   A companion is associated with an individual Sprite.
-   The Sprite can be woken for a real simulation job.
-   A scheduled simulation job executes successfully.
-   State and events persist outside the Sprite.
-   The job is safe to retry.
-   A supported connector is genuinely invoked from the Sprite runtime.

## Intelligence

-   Companion needs change through activities and time.
-   Personality is represented as structured state.
-   Repeated experiences influence preferences or traits.
-   Emotions react to context.
-   Memory records are sourced from real events.
-   Behaviour differs across companions with different profiles.
-   Decisions have inspectable traces.

## World and adventures

-   A player can send a companion on an adventure.
-   Activities have validated outcomes.
-   Destinations and activity definitions are data-driven.
-   Discoveries and rewards are persisted.
-   Offline simulation can advance an adventure.

## Diary and conversation

-   Diary entries use verified event records.
-   Unsupported claims are rejected.
-   Conversation can retrieve relevant memories.
-   The companion's response reflects its current personality and
    context.

## Social

-   Two independently owned companions can encounter each other.
-   The shared-world service validates the encounter.
-   Both sides receive appropriate event records.
-   Relationship history is persisted.
-   Blocking and visibility rules are enforced.

## Inventory and kits

-   Items can be owned and equipped.
-   Equipment compatibility is validated.
-   Kits can be defined and selected.
-   Adventure kits are connected to eligible activities.
-   Asset references can be resolved independently of final Blender
    designs.

## Operations

-   Failed simulation jobs can be inspected.
-   Runtime health is visible.
-   Connector failures are handled.
-   Important actions are logged.
-   Account and privacy controls work.

------------------------------------------------------------------------

# 29. Required repository documentation

The coding agent must maintain:

-   `README.md` --- project overview and local setup.
-   `PRODUCT_SPEC.md` --- this specification.
-   `ARCHITECTURE.md` --- actual implemented architecture.
-   `DATA_MODEL.md` --- entities, constraints and relationships.
-   `API.md` --- API contracts.
-   `SIMULATION.md` --- simulation cycle, time model and decision
    engine.
-   `PERSONALITY_MEMORY.md` --- personality, emotion and memory
    algorithms.
-   `SPRITES.md` --- Sprite provisioning, runtime, scheduling and
    lifecycle.
-   `CONNECTORS.md` --- actual connector setup and usage.
-   `SOCIAL_WORLD.md` --- shared-world and encounter rules.
-   `CONTENT_PIPELINE.md` --- destinations, items, kits and asset
    manifest contracts.
-   `SECURITY.md` --- threat model, secrets and privacy.
-   `OPERATIONS.md` --- monitoring, recovery and cost controls.
-   `TESTING.md` --- test strategy and execution.
-   `HACKATHON_COMPLIANCE.md` --- verified Hack-mas requirements and
    evidence.
-   `CHANGELOG.md` --- significant product and engineering changes.

Documentation must reflect the implementation. Do not claim features
work before they have been tested.

------------------------------------------------------------------------

# 30. Instructions to the coding agent

Treat this document as the product and engineering source of truth.

Before coding: 1. Inspect the current Hack-mas rules and current Fly.io
Sprites documentation. 2. Verify the actual connector catalogue and
select a supported connector. 3. Propose the repository structure and
dependency choices. 4. Identify technical uncertainties and resolve them
against official documentation. 5. Define shared types and data
contracts. 6. Produce an implementation plan with dependencies and test
gates.

During implementation: - Do not silently remove product systems. - Do
not replace real simulation with random diary text. - Do not replace a
real Sprite runtime with a normal background worker and claim Sprite
compliance. - Do not fake connector usage. - Do not hardcode companion
personality into dialogue prompts. - Do not allow an LLM to write
authoritative world events. - Do not put privileged credentials in the
client. - Do not couple core systems to placeholder art. - Do not build
final visual designs before the separate design and Blender workstream
begins. - Keep all systems testable and observable. - Record deviations
and explain why they are necessary.

If a feature cannot be fully implemented immediately, preserve its data
contracts, module boundaries and extension points. Clearly mark
implementation status and dependencies. Do not pretend a placeholder is
a completed feature.

The target is a genuinely functioning PIKU product with a persistent
companion living on a Fly.io Sprite, not just a hackathon presentation.

------------------------------------------------------------------------

# FINAL PRODUCT STATEMENT

**PIKU**\
*A little life of its own.*

**A companion living on a Sprite.**

A little companion that begins as an egg, grows through the experiences
you share, develops a personality of its own, explores the world, meets
other companions and remembers the life it lives.

When you leave, its story continues.

When you return, it has something to tell you.
