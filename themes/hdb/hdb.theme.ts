// The hdb theme. `astryx experimental theme editor` wrote this file once and never changes it again.
// The checked settings live in hdb.settings.json and the generated hdb.settings.ts;
// change them with `astryx experimental theme editor set hdb ...`. Add your own changes below: they win over the settings.
import {defineTheme} from '@astryxdesign/core/theme';
import {hdbSettings} from './hdb.settings';

export const hdbTheme = defineTheme({
  extends: hdbSettings,
  name: 'hdb',
});
