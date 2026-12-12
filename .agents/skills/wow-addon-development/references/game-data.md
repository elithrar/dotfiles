# Game data and estimates

## Updating a catalog

Identify the target client, build, source revision or native observation, and the fields it actually establishes. Match records by stable IDs and preserve distinct variants with the same name. For quest rewards, keep guaranteed items, choice groups and quantities separate. An empty group in a partial export leaves that group unknown. A recorded quest can outlive its current availability.

Follow the repository's source and generation rules. Verify receipts against the bytes they identify. When adoption requires a missing source, keep a tested candidate separate and state what prevents adoption. Merge at field level. Diff the generated catalog against the previous one for lost records or fields. Check that reapplying an observation leaves quantities and choices unchanged. For repeatability, compare builds from identical inputs and account for volatile metadata.

For player lookup, exercise the actual command or UI from the built add-on with only the evidence the player has. A record can exist in the catalog yet disappear behind eligibility, zone or reward filters. When historical lookup is requested, provide a way to inspect the record without marking it currently available. Check a changed ID and a same-name variant where available.

## Reconciling delayed reads

An event can announce a change before the authoritative getter reflects it. Keep the observation pending while it can still match a later read. Define the matching key, expiry, and the event or owned timer that triggers another sample. Consume a match once and clear it on expiry or an incompatible context change. Guard deferred callbacks with the pending observation’s identity so a late callback cannot consume or expire a newer observation for the same key. Exercise a stale first read, a later match, duplicate delivery, expiry without a match and a callback that arrives after replacement.

## Calculated values

Define the quantity, units, denominator, and time window before choosing an API. For example, 930 healing delivered over 15 seconds gives 62 healing per second under a full-duration estimate. Decide how instant casts, channels and periodic effects contribute to the requested metric. Test an ordinary case with a hand calculation and an unavailable or zero denominator. Preserve the distinction between a measured zero and an unavailable estimate in the UI.

For restricted combat reads, consult the matching client contract. When the product permits an estimate from a previously readable value, cache only permitted ordinary data, associate it with the relevant player or spell context, and refresh it when a valid read becomes available. Define what the player sees on a cold start or context change with no usable sample.
