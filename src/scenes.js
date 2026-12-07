// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`), registered by index.js with
// `gladys.onSceneAction(key, ...)`.
//
//   - get_snow_report: read the report of ONE resort now and hand its values
//     to the next actions of the scene (outputs);
//   - refresh_snow_reports: refresh every followed resort now.
//
// Both refresh WITHOUT firing scene events (a scene action must never fire a
// trigger: a scene bound to it would loop); the next scheduled refresh fires
// them. Scene TRIGGERS live in src/events.js.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'scenes' });

/** Scene outputs of a report: declared keys only, unknown (null) values left out. */
export function reportOutputs(report, error) {
  const outputs = {
    reachable: !error,
    resort_name: report?.name,
    status: report?.status,
    snow_mountain: report?.snowMountain,
    snow_valley: report?.snowValley,
    new_snow: report?.newSnow,
    lifts_open: report?.liftsOpen,
    snow_condition: report?.snowCondition,
  };
  return Object.fromEntries(
    Object.entries(outputs).filter(([, value]) => value !== null && value !== undefined),
  );
}

export const SCENE_ACTIONS = {
  async get_snow_report(service, { fields }) {
    logger.info(`Scene action get_snow_report <- ${fields.resort}`);
    const resort = service.findResort(fields.resort);
    if (!resort) {
      // Fails this action only: the resort was removed from the configuration.
      throw new Error(`This resort is no longer followed: ${fields.resort}`);
    }
    const { report, error } = await service.refreshResort(resort, { emitEvents: false });
    service.onRefreshed();
    return reportOutputs(report, error);
  },

  async refresh_snow_reports(service) {
    logger.info('Scene action refresh_snow_reports');
    const results = await service.refreshAll({ emitEvents: false });
    const failed = results.filter((result) => result.error).length;
    return { refreshed: results.length - failed, failed };
  },
};
