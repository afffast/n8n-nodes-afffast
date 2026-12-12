/**
 * The event types of the AffFast API. `pnpm spec:build` writes `ALL_EVENT_TYPES` from the enum `EventType`
 * of `spec/openapi/openapi.yaml` (scripts/automation-event-types.mjs). Do not change that list by hand.
 */

/** The value that subscribes an endpoint to each event type. */
export const ANY_EVENT = '*';

/** The event types that the trigger node shows first. */
export const CURATED_EVENT_TYPES = [
	'conversion.created',
	'conversion.status_changed',
	'conversion.updated',
	'payout.created',
	'payout.updated',
	'program.status_changed',
	'commission.changed',
	'connection.failed',
	'anomaly.detected',
	'goal.reached',
	'goal.at_risk',
	'finding.created',
	'weekly_digest.ready',
] as const;

/** All event types that an endpoint can subscribe to, without `*`. `pnpm spec:build` writes this list. */
export const ALL_EVENT_TYPES = [
	'conversion.created',
	'conversion.updated',
	'conversion.status_changed',
	'click.attributed',
	'program.status_changed',
	'commission.changed',
	'payout.created',
	'payout.updated',
	'connection.failed',
	'connection.synced',
	'destination.failed',
	'log_drain.failed',
	'link.pin_fallback',
	'link.paused',
	'link.tracking_started',
	'link.conversions_stopped',
	'direct_program.silent',
	'direct_program.paused',
	'direct_balance.low',
	'direct_membership.created',
	'direct_membership.updated',
	'direct_membership.decided',
	'direct_membership.terms_cut',
	'direct_membership.digest',
	'direct_order.created',
	'direct_order.updated',
	'direct_order.digest',
	'webhook_endpoint.disabled',
	'notification_channel.failed',
	'usage.limit_near',
	'anomaly.detected',
	'weekly_digest.ready',
	'note.created',
	'note.updated',
	'note.deleted',
	'goal.reached',
	'goal.at_risk',
	'finding.created',
	'finding.updated',
	'claim.created',
	'claim.updated',
	'network_request.updated',
	'fraud_alert.created',
	'program_suggestion.created',
	'program_suggestion.updated',
] as const;

/** A readable label: `conversion.status_changed` becomes `Conversion Status Changed`. */
export function eventLabel(type: string): string {
	return type
		.split(/[._]/)
		.map((word) => word.charAt(0).toUpperCase() + word.slice(1))
		.join(' ');
}
