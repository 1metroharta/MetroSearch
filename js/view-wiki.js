/* Вкладка MetroSearch. */

import { $, el, setLoading, state, urlFor, WIKI_LIMIT, IMAGE_PAGE } from './state.js';
import { imageSearch, placeSearch } from './sources-media.js';
import { wikiSearch, wikiTop } from './sources.js';
import { detectLang, esc, highlight, tokensOf } from './util.js';
import { aiCardSkeleton, buildAnswer, paintAnswer, removeAiCard } from './ai.js';
import { emptyState, skeletonList, wikiItem } from './view-common.js';
import { toast } from './share.js';
