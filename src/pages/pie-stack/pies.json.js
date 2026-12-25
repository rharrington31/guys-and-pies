// Names for the Pie Stack game, in the same order as pies.webp
import { stackPies, stackSheet } from '../../lib/site.js';

export const GET = () => Response.json({ ...stackSheet, pies: stackPies.map((p) => [p.name, p.baker.split(' ')[0]]) });
