/**
Mallean's Pinger — расширение для SillyTavern (v1.8.0).
Пингует список эндпоинтов прямо из браузера. URL содержат /v1 —
готовые базовые адреса для вставки в таверну.
v1.5: ресайз панели мышкой за угол, перетаскивание за заголовок,
сортировка, сброс. v1.5.1: /v1 в адресах. v1.5.2: копирование URL
из плавающей панели + автомиграция старых адресов на /v1.
v1.7.0: тема «Авто» — настоящее живое стекло таверны: полупрозрачная
панель (ChatTintColor + blur, как у чата), нативные кнопки .menu_button
и адаптивные статусы; перекрашивается на лету при смене темы SillyTavern.
v1.8.0: группы эндпоинтов (LinkApi, DDtokens, OpenRouter, ElectronHub,
ProxyApi — свои тоже можно) с заголовками в списке, и настройки
отображения: что показывать в плавающей панели, а что — только
в настройках расширения (колонка «Панель» + блок «Отображение»).
Установка: папка malleans-pinger → SillyTavern/data/<профиль>/extensions/
*/
import { extension_settings } from '../../../extensions.js';
import { saveSettingsDebounced } from '../../../../script.js';
const MODULE_KEY = 'malleansPinger';
const MODULE_TITLE = "Mallean's Pinger";
const DEFAULT_TIMEOUT_MS = 6000;
const DEFAULT_ENDPOINTS = [
{ name: 'Global Main', url: 'https://linkapi.ai/v1', group: 'LinkApi' },
{ name: 'US Direct', url: 'https://api.linkapi.ai/v1', group: 'LinkApi' },
{ name: 'CN Optimized', url: 'https://linkapi.pro/v1', group: 'LinkApi' },
{ name: 'HK Direct', url: 'https://hk.linkapi.ai/v1', group: 'LinkApi' },
{ name: 'Прямое подключение (Москва)', url: 'https://ru.linkapi.ai/v1', group: 'LinkApi' },
{ name: 'JP SoftBank', url: 'https://jp.linkapi.ai/v1', group: 'LinkApi' },
{ name: 'Cloudflare CDN', url: 'https://cdn.linkapi.ai/v1', group: 'LinkApi' },
{ name: 'DDtokens', url: 'https://ddtnew.com/v1', group: 'DDtokens' },
{ name: 'OpenRouter', url: 'https://openrouter.ai/api/v1', group: 'OpenRouter' },
{ name: 'ElectronHub', url: 'https://api.electronhub.ai/v1', group: 'ElectronHub' },
{ name: 'ProxyApi', url: 'https://api.proxyapi.ru/v1', group: 'ProxyApi' },
];
const NO_GROUP = 'Без группы';
/** Настройки отображения плавающей панели (что показывать в панели,
а что остаётся только в настройках расширения). */
const DEFAULT_DISPLAY = {
groups: true,       // заголовки групп в панели
url: false,        // URL под названием эндпоинта в панели
status: true,      // колонка задержки/статуса в панели
copy: true,        // кнопка копирования URL в панели
singlePing: true,  // кнопка одиночного пинга в панели
summary: true,     // строка сводки в панели
pingButton: true,  // кнопка «Пинг» в панели
footer: true,      // футер панели (размер кнопки и свотчи тем)
};
const LATENCY_FAST = 300;
const LATENCY_SLOW = 800;
const PING_SVG = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M5 12a10 10 0 0 1 14 0"/><path d="M8.5 15.5a5 5 0 0 1 7 0"/><circle cx="12" cy="19" r="1.7" fill="currentColor" stroke="none"/></svg>';
const COPY_SVG = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>';
const ICON_THEMES = [
{"id":"auto","label":"Авто (прозрачная — под тему таверны)","color":"var(--SmartThemeBodyColor, #dcdcda)","badge":"color-mix(in srgb, var(--SmartThemeChatTintColor, var(--SmartThemeBlurTintColor, rgba(23,23,23,1))) 70%, transparent)","ring":"var(--SmartThemeBorderColor, rgba(0,0,0,0.5))","glow":"color-mix(in srgb, var(--SmartThemeQuoteColor, rgb(225,138,36)) 45%, transparent)","shadow":"var(--SmartThemeShadowColor, rgba(0,0,0,0.5))","shadowStrong":"var(--SmartThemeShadowColor, rgba(0,0,0,0.5))","panel":{"bg":"color-mix(in srgb, var(--SmartThemeChatTintColor, var(--SmartThemeBlurTintColor, rgba(23,23,23,1))) 75%, transparent)","border":"var(--SmartThemeBorderColor, rgba(0,0,0,0.5))","shadow":"0 12px 42px var(--SmartThemeShadowColor, rgba(0,0,0,0.5))","text":"var(--SmartThemeBodyColor, #dcdcda)","accent":"var(--SmartThemeQuoteColor, rgb(225,138,36))","soft":"color-mix(in srgb, var(--SmartThemeQuoteColor, rgb(225,138,36)) 40%, var(--SmartThemeBodyColor, #dcdcda))","muted":"color-mix(in srgb, var(--SmartThemeBodyColor, #dcdcda) 55%, transparent)","header-bg":"color-mix(in srgb, var(--SmartThemeQuoteColor, rgb(225,138,36)) 8%, transparent)","header-border":"color-mix(in srgb, var(--SmartThemeBorderColor, rgba(0,0,0,0.5)) 80%, transparent)","row-border":"color-mix(in srgb, var(--SmartThemeBorderColor, rgba(0,0,0,0.5)) 55%, transparent)","btn-bg":"color-mix(in srgb, var(--SmartThemeQuoteColor, rgb(225,138,36)) 18%, var(--SmartThemeBlurTintColor, rgba(23,23,23,1)))","btn-shadow":"var(--SmartThemeShadowColor, rgba(0,0,0,0.5))","hover-bg":"color-mix(in srgb, var(--SmartThemeBodyColor, #dcdcda) 12%, transparent)"},"ui":{"deep":"var(--SmartThemeBodyColor, #dcdcda)","mid":"var(--SmartThemeQuoteColor, rgb(225,138,36))","accent":"var(--SmartThemeQuoteColor, rgb(225,138,36))","soft":"color-mix(in srgb, var(--SmartThemeQuoteColor, rgb(225,138,36)) 45%, var(--SmartThemeBodyColor, #dcdcda))","border":"color-mix(in srgb, var(--SmartThemeBorderColor, rgba(0,0,0,0.5)) 70%, transparent)","hover":"color-mix(in srgb, var(--SmartThemeBodyColor, #dcdcda) 10%, transparent)","hover-strong":"color-mix(in srgb, var(--SmartThemeBodyColor, #dcdcda) 25%, transparent)"},"svg":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 240\" width=\"240\" height=\"240\">\n<path d=\"M 120,32 A 88,88 0 0 0 120,208 Z\" fill=\"currentColor\" opacity=\"0.3\"/>\n<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"6.4\" stroke-linecap=\"round\"><path d=\"M 101.59,75.25 A 27,27 0 0 0 98.72,111.62\"/>\n<path d=\"M 138.41,75.25 A 27,27 0 0 1 141.28,111.62\"/>\n<path d=\"M 92.94,61.58 A 43,43 0 0 0 86.58,122.06\"/>\n<path d=\"M 147.06,61.58 A 43,43 0 0 1 153.42,122.06\"/>\n<path d=\"M 85.32,47.27 A 59,59 0 0 0 74.8,132.92\"/>\n<path d=\"M 154.68,47.27 A 59,59 0 0 1 165.2,132.92\"/>\n<path d=\"M 79.15,32.1 A 75,75 0 0 0 63.4,144.2\"/>\n<path d=\"M 160.85,32.1 A 75,75 0 0 1 176.6,144.2\"/>\n</g>\n<polygon points=\"118.4,104 121.6,104 127,160 113,160\" fill=\"currentColor\" opacity=\"0.85\"/>\n<circle cx=\"120\" cy=\"95\" r=\"12\" fill=\"currentColor\"/>\n<circle cx=\"120\" cy=\"120\" r=\"88\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"4\" opacity=\"0.4\"/>\n</svg>"},
{"id":"modern","label":"Современный (антенна)","color":"#5b2ba6","badge":"radial-gradient(circle at 32% 28%, #f6efff 0%, #e6d6fb 55%, #cdb2f0 100%)","ring":"#b794e8","glow":"rgba(160,110,224,0.55)","shadow":"rgba(46,0,85,0.75)","shadowStrong":"rgba(77,26,128,0.9)","panel":{"bg":"linear-gradient(165deg, rgba(46,0,85,0.98), rgba(32,0,59,0.99))","border":"rgba(160,110,224,0.4)","shadow":"0 12px 42px rgba(46,0,85,0.75), 0 0 24px rgba(160,110,224,0.18)","text":"#efe6ff","accent":"#a06ee0","soft":"#d9c2f7","muted":"rgba(239,230,255,0.45)","header-bg":"linear-gradient(135deg, rgba(77,26,128,0.45), rgba(46,0,85,0.3))","header-border":"rgba(160,110,224,0.3)","row-border":"rgba(160,110,224,0.14)","btn-bg":"linear-gradient(135deg, #4d1a80, #2e0055 60%, #240147)","btn-shadow":"rgba(46,0,85,0.55)","hover-bg":"rgba(46,0,85,0.45)"},"ui":{"deep":"#2e0055","mid":"#4d1a80","accent":"#a06ee0","soft":"#d9c2f7","border":"rgba(46,0,85,0.16)","hover":"rgba(46,0,85,0.08)","hover-strong":"rgba(46,0,85,0.45)"},"svg":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 240\" width=\"240\" height=\"240\">\n<defs>\n<linearGradient id=\"ant-arc\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#8a4fd0\"/><stop offset=\"1\" stop-color=\"#5b2ba6\"/></linearGradient>\n<linearGradient id=\"ant-mast\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#6a34b4\"/><stop offset=\"1\" stop-color=\"#47208c\"/></linearGradient>\n<radialGradient id=\"ant-ball\" cx=\"0.38\" cy=\"0.3\" r=\"1\"><stop offset=\"0\" stop-color=\"#8a4fd0\"/><stop offset=\"1\" stop-color=\"#5b2ba6\"/></radialGradient>\n</defs>\n<g fill=\"none\" stroke=\"url(#ant-arc)\" stroke-width=\"6.4\"><path d=\"M 101.59,75.25 A 27,27 0 0 0 98.72,111.62\"/>\n<path d=\"M 138.41,75.25 A 27,27 0 0 1 141.28,111.62\"/>\n<path d=\"M 92.94,61.58 A 43,43 0 0 0 86.58,122.06\"/>\n<path d=\"M 147.06,61.58 A 43,43 0 0 1 153.42,122.06\"/>\n<path d=\"M 85.32,47.27 A 59,59 0 0 0 74.8,132.92\"/>\n<path d=\"M 154.68,47.27 A 59,59 0 0 1 165.2,132.92\"/>\n<path d=\"M 79.15,32.1 A 75,75 0 0 0 63.4,144.2\"/>\n<path d=\"M 160.85,32.1 A 75,75 0 0 1 176.6,144.2\"/>\n</g>\n<polygon points=\"90,187 120,187 120,156\" fill=\"#4a2386\"/>\n<polygon points=\"120,187 150,187 120,156\" fill=\"#5a2b9c\"/>\n<polygon points=\"90,187 150,187 143,180 97,180\" fill=\"#38196b\" opacity=\"0.7\"/>\n<polygon points=\"118.4,104 121.6,104 127,160 113,160\" fill=\"url(#ant-mast)\"/>\n<path d=\"M 112,162 L 120,154 L 128,162\" fill=\"none\" stroke=\"#ffffff\" stroke-width=\"2.4\"/>\n<rect x=\"119.15\" y=\"103\" width=\"1.7\" height=\"52\" fill=\"#ffffff\"/>\n<circle cx=\"120\" cy=\"95\" r=\"12\" fill=\"url(#ant-ball)\"/>\n</svg>"},
{"id":"china","label":"Китайский (узел)","color":"#0d5c50","badge":"radial-gradient(circle at 32% 28%, #f2fffb 0%, #d9f7ef 55%, #b5ecdf 100%)","ring":"#6fd8c4","glow":"rgba(78,216,194,0.55)","shadow":"rgba(6,48,42,0.85)","shadowStrong":"rgba(13,92,80,0.95)","panel":{"bg":"linear-gradient(165deg, rgba(13,92,80,0.98), rgba(6,48,42,0.99))","border":"rgba(78,216,194,0.4)","shadow":"0 12px 42px rgba(6,48,42,0.75), 0 0 24px rgba(78,216,194,0.15)","text":"#eafffa","accent":"#4ed8c2","soft":"#bdeee4","muted":"rgba(234,255,250,0.45)","header-bg":"linear-gradient(135deg, rgba(13,92,80,0.5), rgba(6,48,42,0.35))","header-border":"rgba(78,216,194,0.3)","row-border":"rgba(78,216,194,0.15)","btn-bg":"linear-gradient(135deg, #178a72, #0d5c50 60%, #084238)","btn-shadow":"rgba(6,48,42,0.6)","hover-bg":"rgba(78,216,194,0.22)"},"ui":{"deep":"#062a1f","mid":"#0d5c50","accent":"#2bb09a","soft":"#bdeee4","border":"rgba(6,42,31,0.16)","hover":"rgba(6,42,31,0.08)","hover-strong":"rgba(11,61,46,0.55)"},"svg":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 240\" width=\"240\" height=\"240\">\n<defs>\n<linearGradient id=\"knot-body\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#aef0e2\"/><stop offset=\"1\" stop-color=\"#62d6c0\"/></linearGradient>\n<g id=\"knot-u\">\n<path d=\"M 90,114 C 100,104 110,94 124,80 C 136,68 146,56 140,44 C 134,33 106,33 100,44 C 94,56 104,68 116,80 C 130,94 140,104 150,114\" fill=\"none\" stroke=\"#2bb09a\" stroke-width=\"11\" stroke-linecap=\"round\"/>\n<path d=\"M 90,114 C 100,104 110,94 124,80 C 136,68 146,56 140,44 C 134,33 106,33 100,44 C 94,56 104,68 116,80 C 130,94 140,104 150,114\" fill=\"none\" stroke=\"url(#knot-body)\" stroke-width=\"8.2\" stroke-linecap=\"round\"/>\n<path d=\"M 104,42 C 110,35 130,35 136,42\" fill=\"none\" stroke=\"#eafffb\" stroke-width=\"2.8\" stroke-linecap=\"round\" opacity=\"0.7\"/>\n<path d=\"M 97,58 C 95,52 97,46 100,42\" fill=\"none\" stroke=\"#eafffb\" stroke-width=\"2.2\" stroke-linecap=\"round\" opacity=\"0.4\"/>\n</g>\n</defs>\n<use href=\"#knot-u\"/>\n<use href=\"#knot-u\" transform=\"rotate(90 120 114)\"/>\n<use href=\"#knot-u\" transform=\"rotate(180 120 114)\"/>\n<use href=\"#knot-u\" transform=\"rotate(270 120 114)\"/>\n<path d=\"M 112,76 C 118,82 124,88 132,96\" fill=\"none\" stroke=\"#2bb09a\" stroke-width=\"11\" stroke-linecap=\"round\"/>\n<path d=\"M 112,76 C 118,82 124,88 132,96\" fill=\"none\" stroke=\"url(#knot-body)\" stroke-width=\"8.2\" stroke-linecap=\"round\"/>\n<g fill=\"none\" stroke=\"#45c4b0\" stroke-width=\"2.8\" stroke-linecap=\"round\">\n<path d=\"M 123.01,118.34 A 4.5,4.5 0 1 0 116.99,118.34 M 126.36,122.06 A 9.5,9.5 0 1 0 113.64,122.06 M 129.7,125.78 A 14.5,14.5 0 1 0 110.3,125.78 M 132.71,129.12 A 19,19 0 1 0 107.29,129.12\"/>\n</g>\n</svg>"},
{"id":"japan","label":"Японский (сакура)","color":"#a63866","badge":"radial-gradient(circle at 32% 28%, #fff7fa 0%, #ffe4ee 55%, #ffc9dd 100%)","ring":"#f5a8c4","glow":"rgba(255,158,196,0.55)","shadow":"rgba(104,26,60,0.8)","shadowStrong":"rgba(166,56,102,0.95)","panel":{"bg":"linear-gradient(165deg, rgba(166,56,102,0.98), rgba(104,26,60,0.99))","border":"rgba(255,158,196,0.4)","shadow":"0 12px 42px rgba(104,26,60,0.75), 0 0 24px rgba(255,158,196,0.16)","text":"#fff0f6","accent":"#ff9ec4","soft":"#ffd6e6","muted":"rgba(255,240,246,0.45)","header-bg":"linear-gradient(135deg, rgba(214,86,140,0.5), rgba(166,56,102,0.35))","header-border":"rgba(255,158,196,0.3)","row-border":"rgba(255,158,196,0.15)","btn-bg":"linear-gradient(135deg, #d6568c, #a63866 60%, #7c2a4e)","btn-shadow":"rgba(104,26,60,0.6)","hover-bg":"rgba(255,158,196,0.22)"},"ui":{"deep":"#7c2a4e","mid":"#a63866","accent":"#e86fa0","soft":"#ffd6e6","border":"rgba(104,26,60,0.16)","hover":"rgba(104,26,60,0.08)","hover-strong":"rgba(104,26,60,0.5)"},"svg":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 240\" width=\"240\" height=\"240\">\n<defs>\n<radialGradient id=\"sak-fill\" gradientUnits=\"userSpaceOnUse\" cx=\"120\" cy=\"118\" r=\"95\"><stop offset=\"0\" stop-color=\"#fde9f1\"/><stop offset=\"1\" stop-color=\"#f7c3d7\"/></radialGradient>\n<g id=\"sak-p\">\n<path d=\"M 120,112 C 96,102 84,78 88,58 C 91,42 104,32 114,36 L 120,44 L 126,36 C 136,32 149,42 152,58 C 156,78 144,102 120,112 Z\" fill=\"url(#sak-fill)\" stroke=\"#f094b6\" stroke-width=\"2.8\" stroke-linejoin=\"round\"/>\n</g>\n</defs>\n<use href=\"#sak-p\"/>\n<use href=\"#sak-p\" transform=\"rotate(72 120 118)\"/>\n<use href=\"#sak-p\" transform=\"rotate(144 120 118)\"/>\n<use href=\"#sak-p\" transform=\"rotate(216 120 118)\"/>\n<use href=\"#sak-p\" transform=\"rotate(288 120 118)\"/>\n\n<g stroke=\"#ef8fb2\" stroke-width=\"2\" stroke-linecap=\"round\" fill=\"none\"><path d=\"M 120,92 L 120,61\"/><circle cx=\"120\" cy=\"58\" r=\"3.1\" fill=\"#ef8fb2\" stroke=\"none\"/>\n<path d=\"M 126.29,92.77 L 131.85,70.46\"/><circle cx=\"132.58\" cy=\"67.54\" r=\"3.1\" fill=\"#ef8fb2\" stroke=\"none\"/>\n<path d=\"M 113.71,92.77 L 108.15,70.46\"/><circle cx=\"107.42\" cy=\"67.54\" r=\"3.1\" fill=\"#ef8fb2\" stroke=\"none\"/>\n<path d=\"M 132.21,95.04 L 140.19,80.03\"/><circle cx=\"141.6\" cy=\"77.38\" r=\"3.1\" fill=\"#ef8fb2\" stroke=\"none\"/>\n<path d=\"M 107.79,95.04 L 99.81,80.03\"/><circle cx=\"98.4\" cy=\"77.38\" r=\"3.1\" fill=\"#ef8fb2\" stroke=\"none\"/>\n<path d=\"M 97.48,105 L 79.3,94.5\"/><circle cx=\"76.7\" cy=\"93\" r=\"3.1\" fill=\"#ef8fb2\" stroke=\"none\"/>\n<path d=\"M 94.77,111.71 L 68.57,105.18\"/><circle cx=\"65.66\" cy=\"104.45\" r=\"3.1\" fill=\"#ef8fb2\" stroke=\"none\"/>\n<path d=\"M 94.02,118.91 L 75.03,119.57\"/><circle cx=\"72.03\" cy=\"119.68\" r=\"3.1\" fill=\"#ef8fb2\" stroke=\"none\"/>\n<path d=\"M 145.23,111.71 L 165.6,106.63\"/><circle cx=\"168.51\" cy=\"105.9\" r=\"3.1\" fill=\"#ef8fb2\" stroke=\"none\"/>\n<path d=\"M 145.98,118.91 L 172.97,119.85\"/><circle cx=\"175.97\" cy=\"119.95\" r=\"3.1\" fill=\"#ef8fb2\" stroke=\"none\"/>\n<path d=\"M 142.52,105 L 158.97,95.5\"/><circle cx=\"161.57\" cy=\"94\" r=\"3.1\" fill=\"#ef8fb2\" stroke=\"none\"/>\n</g>\n<circle cx=\"120\" cy=\"120\" r=\"29\" fill=\"#fdeaf2\" stroke=\"#f094b6\" stroke-width=\"2.6\"/>\n<g fill=\"none\" stroke=\"#ef8fb2\" stroke-width=\"2.8\" stroke-linecap=\"round\">\n<path d=\"M 123.69,125.73 A 6,6 0 1 0 116.31,125.73 M 126.77,129.67 A 11,11 0 1 0 113.23,129.67 M 129.85,133.61 A 16,16 0 1 0 110.15,133.61 M 133.24,137.94 A 21.5,21.5 0 1 0 106.76,137.94\"/>\n<path d=\"M 123.29,122.2 A 3.5,3.5 0 1 0 116.71,122.2\"/>\n</g>\n</svg>"},
{"id":"mafia","label":"Мафия (сургучная печать)","color":"#5e111a","badge":"radial-gradient(circle at 32% 28%, #fff8ea 0%, #f9e7c6 55%, #eed3a0 100%)","ring":"#d9a94f","glow":"rgba(232,181,74,0.5)","shadow":"rgba(48,8,14,0.85)","shadowStrong":"rgba(94,17,26,0.95)","panel":{"bg":"linear-gradient(165deg, rgba(94,17,26,0.98), rgba(48,8,14,0.99))","border":"rgba(232,181,74,0.4)","shadow":"0 12px 42px rgba(48,8,14,0.8), 0 0 24px rgba(232,181,74,0.14)","text":"#fdf3e3","accent":"#e8b54a","soft":"#f3d9a4","muted":"rgba(253,243,227,0.45)","header-bg":"linear-gradient(135deg, rgba(232,181,74,0.18), rgba(48,8,14,0.4))","header-border":"rgba(232,181,74,0.3)","row-border":"rgba(232,181,74,0.15)","btn-bg":"linear-gradient(135deg, #7c1622, #5e111a 60%, #3a0a10)","btn-shadow":"rgba(48,8,14,0.65)","hover-bg":"rgba(232,181,74,0.22)"},"ui":{"deep":"#3a0a10","mid":"#5e111a","accent":"#a8761a","soft":"#f3d9a4","border":"rgba(58,10,16,0.16)","hover":"rgba(58,10,16,0.08)","hover-strong":"rgba(58,10,16,0.5)"},"svg":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 240\" width=\"240\" height=\"240\">\n<defs>\n<linearGradient id=\"seal-gold\" gradientUnits=\"userSpaceOnUse\" x1=\"40\" y1=\"30\" x2=\"210\" y2=\"220\"><stop offset=\"0\" stop-color=\"#ffe9b8\"/><stop offset=\"0.45\" stop-color=\"#f2b95c\"/><stop offset=\"0.78\" stop-color=\"#c07818\"/><stop offset=\"1\" stop-color=\"#8a4e0e\"/></linearGradient>\n<radialGradient id=\"seal-red\" cx=\"0.42\" cy=\"0.34\" r=\"0.95\"><stop offset=\"0\" stop-color=\"#a01a2c\"/><stop offset=\"1\" stop-color=\"#6d0f1d\"/></radialGradient>\n<linearGradient id=\"seal-arc\" gradientUnits=\"userSpaceOnUse\" x1=\"0\" y1=\"50\" x2=\"0\" y2=\"185\"><stop offset=\"0\" stop-color=\"#e0a55c\"/><stop offset=\"1\" stop-color=\"#c05a40\"/></linearGradient>\n</defs>\n<path d=\"M 229.05,118 C 229.72,112.7 224.89,106.88 222.44,101.78 C 219.99,96.67 216.65,92.17 214.35,87.34 C 212.05,82.52 211.8,76.85 208.63,72.84 C 205.46,68.83 199.64,66.2 195.31,63.28 C 190.98,60.37 185.41,59.7 182.64,55.36 C 179.87,51.01 180.73,43.27 178.7,37.2 C 176.67,31.13 174.85,22.12 170.47,18.95 C 166.1,15.77 158.37,17.34 152.45,18.13 C 146.53,18.92 140.34,23.02 134.94,23.7 C 129.53,24.38 124.97,22.13 120,22.21 C 115.03,22.3 109.87,22.76 105.14,24.18 C 100.42,25.61 96.74,29.97 91.65,30.75 C 86.56,31.53 80.78,29.36 74.58,28.87 C 68.39,28.37 59.37,25.41 54.46,27.8 C 49.56,30.18 46.73,37.2 45.16,43.16 C 43.59,49.12 46.24,58.03 45.04,63.54 C 43.83,69.04 40.78,72.09 37.93,76.18 C 35.08,80.27 30.06,83.62 27.93,88.08 C 25.8,92.55 26.53,97.99 25.14,102.98 C 23.74,107.96 21.88,112.63 19.58,118 C 17.27,123.37 11.35,129.76 11.3,135.22 C 11.26,140.67 14.73,146.69 19.33,150.71 C 23.92,154.73 34.1,156.06 38.87,159.34 C 43.64,162.61 46,165.67 47.94,170.36 C 49.88,175.05 48.39,182.61 50.52,187.48 C 52.65,192.36 56.79,196.15 60.72,199.6 C 64.64,203.04 69.7,204.78 74.06,208.16 C 78.42,211.54 81.97,217.67 86.89,219.9 C 91.82,222.12 98.09,223.36 103.61,221.5 C 109.12,219.64 114.99,211.62 120,208.74 C 125.01,205.85 128.54,203.57 133.65,204.18 C 138.76,204.78 144.95,211.06 150.66,212.35 C 156.36,213.65 162.95,213.87 167.87,211.94 C 172.78,210.02 175.96,204.28 180.15,200.79 C 184.35,197.31 189.24,194.8 193.05,191.05 C 196.86,187.3 201.59,183.56 203.01,178.31 C 204.43,173.06 201.59,165.12 201.55,159.55 C 201.52,153.98 199.96,149.22 202.78,144.9 C 205.6,140.57 214.08,138.08 218.45,133.59 C 222.83,129.11 228.39,123.3 229.05,118 Z\" fill=\"url(#seal-gold)\" stroke=\"#8a5514\" stroke-width=\"1.5\"/>\n<circle cx=\"120\" cy=\"118\" r=\"78.5\" fill=\"none\" stroke=\"#ffdf9e\" stroke-width=\"2\" opacity=\"0.7\"/>\n<circle cx=\"120\" cy=\"118\" r=\"74\" fill=\"url(#seal-red)\" stroke=\"#7a4a10\" stroke-width=\"2\"/>\n<circle cx=\"120\" cy=\"118\" r=\"67\" fill=\"none\" stroke=\"#d99a55\" stroke-width=\"2.8\"/>\n<g fill=\"none\" stroke=\"#4a0810\" stroke-width=\"3\" stroke-linecap=\"round\" opacity=\"0.8\" transform=\"translate(0,1.3)\"><path d=\"M 130.88,121.07 A 12,12 0 1 0 109.12,121.07\"/>\n<path d=\"M 128.74,135.64 A 21.5,21.5 0 1 0 111.26,135.64\"/>\n<path d=\"M 133.59,143.86 A 31,31 0 1 0 106.41,143.86\"/>\n<path d=\"M 139.01,151.76 A 40.5,40.5 0 1 0 100.99,151.76\"/>\n<path d=\"M 145,159.3 A 50,50 0 1 0 95,159.3\"/>\n<path d=\"M 151,165.61 A 58.5,58.5 0 1 0 89,165.61\"/>\n</g>\n<g fill=\"none\" stroke=\"url(#seal-arc)\" stroke-width=\"3\" stroke-linecap=\"round\"><path d=\"M 130.88,121.07 A 12,12 0 1 0 109.12,121.07\"/>\n<path d=\"M 128.74,135.64 A 21.5,21.5 0 1 0 111.26,135.64\"/>\n<path d=\"M 133.59,143.86 A 31,31 0 1 0 106.41,143.86\"/>\n<path d=\"M 139.01,151.76 A 40.5,40.5 0 1 0 100.99,151.76\"/>\n<path d=\"M 145,159.3 A 50,50 0 1 0 95,159.3\"/>\n<path d=\"M 151,165.61 A 58.5,58.5 0 1 0 89,165.61\"/>\n</g>\n<ellipse cx=\"78\" cy=\"52\" rx=\"22\" ry=\"10\" fill=\"#ffffff\" opacity=\"0.32\" transform=\"rotate(-32 78 52)\"/>\n<ellipse cx=\"168\" cy=\"192\" rx=\"16\" ry=\"7\" fill=\"#ffffff\" opacity=\"0.22\" transform=\"rotate(-30 168 192)\"/>\n</svg>"},
{"id":"future","label":"Футуристичный (неон-гекс)","color":"#35e0ff","badge":"radial-gradient(circle at 32% 28%, #2a3180 0%, #161b52 55%, #0a0d30 100%)","ring":"#35e0ff","glow":"rgba(53,224,255,0.55)","shadow":"rgba(6,8,30,0.9)","shadowStrong":"rgba(122,107,255,0.9)","panel":{"bg":"linear-gradient(165deg, rgba(22,27,82,0.98), rgba(8,10,40,0.99))","border":"rgba(53,224,255,0.4)","shadow":"0 12px 42px rgba(6,8,30,0.85), 0 0 24px rgba(232,74,232,0.18)","text":"#e4f6ff","accent":"#35e0ff","soft":"#a5f3fc","muted":"rgba(228,246,255,0.45)","header-bg":"linear-gradient(135deg, rgba(53,224,255,0.16), rgba(232,74,232,0.12))","header-border":"rgba(53,224,255,0.3)","row-border":"rgba(53,224,255,0.14)","btn-bg":"linear-gradient(135deg, #232a7c, #10154e 60%, #0a0d30)","btn-shadow":"rgba(6,8,30,0.7)","hover-bg":"rgba(53,224,255,0.2)"},"ui":{"deep":"#0a0d30","mid":"#232a7c","accent":"#0891b2","soft":"#a5f3fc","border":"rgba(10,13,48,0.16)","hover":"rgba(10,13,48,0.08)","hover-strong":"rgba(10,13,48,0.5)"},"svg":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 240\" width=\"240\" height=\"240\">\n<defs>\n<linearGradient id=\"hex-edge\" gradientUnits=\"userSpaceOnUse\" x1=\"34\" y1=\"19\" x2=\"206\" y2=\"217\"><stop offset=\"0\" stop-color=\"#3ae0ff\"/><stop offset=\"0.5\" stop-color=\"#7a6bff\"/><stop offset=\"1\" stop-color=\"#f04ae8\"/></linearGradient>\n<radialGradient id=\"hex-bg\" cx=\"0.5\" cy=\"0.42\" r=\"0.75\"><stop offset=\"0\" stop-color=\"#232a7c\"/><stop offset=\"1\" stop-color=\"#0b0e38\"/></radialGradient>\n</defs>\n<path d=\"M 114,22.46 Q 120,19 126,22.46 L 199.73,65.03 Q 205.74,68.5 205.74,75.43 L 205.74,160.57 Q 205.74,167.5 199.73,170.97 L 126,213.53 Q 120,217 114,213.53 L 40.27,170.97 Q 34.26,167.5 34.26,160.57 L 34.26,75.43 Q 34.26,68.5 40.27,65.03 Z\" fill=\"none\" stroke=\"url(#hex-edge)\" stroke-width=\"10\" opacity=\"0.3\" stroke-linejoin=\"round\"/>\n<path d=\"M 114,22.46 Q 120,19 126,22.46 L 199.73,65.03 Q 205.74,68.5 205.74,75.43 L 205.74,160.57 Q 205.74,167.5 199.73,170.97 L 126,213.53 Q 120,217 114,213.53 L 40.27,170.97 Q 34.26,167.5 34.26,160.57 L 34.26,75.43 Q 34.26,68.5 40.27,65.03 Z\" fill=\"url(#hex-bg)\" stroke=\"url(#hex-edge)\" stroke-width=\"4.6\" stroke-linejoin=\"round\"/>\n<path d=\"M 114.3,27.24 Q 120,23.95 125.7,27.24 L 195.75,67.68 Q 201.45,70.97 201.45,77.56 L 201.45,158.44 Q 201.45,165.03 195.75,168.32 L 125.7,208.76 Q 120,212.05 114.3,208.76 L 44.25,168.32 Q 38.55,165.03 38.55,158.44 L 38.55,77.56 Q 38.55,70.97 44.25,67.68 Z\" fill=\"none\" stroke=\"#ffffff\" stroke-width=\"1.4\" opacity=\"0.5\" stroke-linejoin=\"round\"/>\n<g fill=\"none\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M 58,76 V 156\" stroke=\"#e84ae8\"/>\n<circle cx=\"58\" cy=\"76\" r=\"3.2\" fill=\"#0d1040\" stroke=\"#e84ae8\" stroke-width=\"2\"/>\n<circle cx=\"58\" cy=\"156\" r=\"3.2\" fill=\"#0d1040\" stroke=\"#e84ae8\" stroke-width=\"2\"/>\n<path d=\"M 182,76 V 156\" stroke=\"#e84ae8\"/>\n<circle cx=\"182\" cy=\"76\" r=\"3.2\" fill=\"#0d1040\" stroke=\"#e84ae8\" stroke-width=\"2\"/>\n<circle cx=\"182\" cy=\"156\" r=\"3.2\" fill=\"#0d1040\" stroke=\"#e84ae8\" stroke-width=\"2\"/>\n<path d=\"M 120,32 V 58\" stroke=\"#e84ae8\"/><circle cx=\"120\" cy=\"58\" r=\"2\" fill=\"#e84ae8\" stroke=\"none\"/>\n<path d=\"M 80,50 L 98,62 V 80\" stroke=\"#35e0ff\"/><circle cx=\"80\" cy=\"50\" r=\"2\" fill=\"#35e0ff\" stroke=\"none\"/>\n<path d=\"M 160,50 L 142,62 V 74\" stroke=\"#e84ae8\"/><circle cx=\"160\" cy=\"50\" r=\"2\" fill=\"#e84ae8\" stroke=\"none\"/>\n<path d=\"M 44,98 H 60 L 68,106 V 126\" stroke=\"#35e0ff\"/><circle cx=\"44\" cy=\"98\" r=\"2\" fill=\"#35e0ff\" stroke=\"none\"/>\n<path d=\"M 196,98 H 180 L 172,106 V 126\" stroke=\"#35e0ff\"/><circle cx=\"196\" cy=\"98\" r=\"2\" fill=\"#35e0ff\" stroke=\"none\"/>\n<path d=\"M 92,44 L 104,52\" stroke=\"#e84ae8\"/><circle cx=\"92\" cy=\"44\" r=\"2\" fill=\"#e84ae8\" stroke=\"none\"/>\n<path d=\"M 148,44 L 136,52\" stroke=\"#35e0ff\"/><circle cx=\"148\" cy=\"44\" r=\"2\" fill=\"#35e0ff\" stroke=\"none\"/>\n<path d=\"M 62,148 L 78,160 H 94\" stroke=\"#35e0ff\"/><circle cx=\"62\" cy=\"148\" r=\"2\" fill=\"#35e0ff\" stroke=\"none\"/>\n<path d=\"M 178,148 L 162,160 H 146\" stroke=\"#e84ae8\"/><circle cx=\"178\" cy=\"148\" r=\"2\" fill=\"#e84ae8\" stroke=\"none\"/>\n<path d=\"M 86,176 L 102,188\" stroke=\"#35e0ff\"/><circle cx=\"86\" cy=\"176\" r=\"2\" fill=\"#35e0ff\" stroke=\"none\"/>\n<path d=\"M 154,176 L 138,188\" stroke=\"#e84ae8\"/><circle cx=\"154\" cy=\"176\" r=\"2\" fill=\"#e84ae8\" stroke=\"none\"/></g>\n<g fill=\"none\" stroke=\"#35e0ff\" stroke-width=\"8\" stroke-linecap=\"round\" opacity=\"0.28\"><path d=\"M 129.23,117.82 A 15,15 0 1 0 110.77,117.82 M 134.16,124.12 A 23,23 0 1 0 105.84,124.12 M 139.09,130.43 A 31,31 0 1 0 100.91,130.43\"/><path d=\"M 120,113 V 194\"/></g>\n<g fill=\"none\" stroke=\"#35e0ff\" stroke-width=\"3.6\" stroke-linecap=\"round\"><path d=\"M 129.23,117.82 A 15,15 0 1 0 110.77,117.82 M 134.16,124.12 A 23,23 0 1 0 105.84,124.12 M 139.09,130.43 A 31,31 0 1 0 100.91,130.43\"/><path d=\"M 120,113 V 194\"/></g>\n<circle cx=\"120\" cy=\"106\" r=\"6.8\" fill=\"#0d1040\" stroke=\"#35e0ff\" stroke-width=\"3.6\"/>\n<circle cx=\"120\" cy=\"198\" r=\"3.2\" fill=\"#0d1040\" stroke=\"#35e0ff\" stroke-width=\"2\"/>\n<circle cx=\"70\" cy=\"132\" r=\"1.6\" fill=\"#35e0ff\" opacity=\"0.7\"/>\n<circle cx=\"170\" cy=\"132\" r=\"1.6\" fill=\"#e84ae8\" opacity=\"0.7\"/>\n<circle cx=\"100\" cy=\"170\" r=\"1.4\" fill=\"#35e0ff\" opacity=\"0.7\"/>\n</svg>"},
{"id":"network","label":"Сетевой (хаб)","color":"#1c4a6e","badge":"radial-gradient(circle at 32% 28%, #f5faff 0%, #ddeefb 55%, #bcdcf2 100%)","ring":"#8fc3e0","glow":"rgba(124,196,240,0.55)","shadow":"rgba(12,36,58,0.85)","shadowStrong":"rgba(28,74,110,0.95)","panel":{"bg":"linear-gradient(165deg, rgba(28,74,110,0.98), rgba(12,36,58,0.99))","border":"rgba(124,196,240,0.4)","shadow":"0 12px 42px rgba(12,36,58,0.8), 0 0 24px rgba(124,196,240,0.15)","text":"#eef7ff","accent":"#7cc4f0","soft":"#cfe8fa","muted":"rgba(238,247,255,0.45)","header-bg":"linear-gradient(135deg, rgba(28,74,110,0.5), rgba(12,36,58,0.35))","header-border":"rgba(124,196,240,0.3)","row-border":"rgba(124,196,240,0.15)","btn-bg":"linear-gradient(135deg, #2a6a9e, #1c4a6e 60%, #123452)","btn-shadow":"rgba(12,36,58,0.65)","hover-bg":"rgba(124,196,240,0.22)"},"ui":{"deep":"#123452","mid":"#1c4a6e","accent":"#3d87b8","soft":"#cfe8fa","border":"rgba(18,52,82,0.16)","hover":"rgba(18,52,82,0.08)","hover-strong":"rgba(18,52,82,0.5)"},"svg":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 240\" width=\"240\" height=\"240\">\n<defs>\n<radialGradient id=\"hub-disc\" cx=\"0.38\" cy=\"0.32\" r=\"1\"><stop offset=\"0\" stop-color=\"#85bede\"/><stop offset=\"1\" stop-color=\"#4f8aba\"/></radialGradient>\n<radialGradient id=\"hub-node\" cx=\"0.38\" cy=\"0.32\" r=\"1\"><stop offset=\"0\" stop-color=\"#9ccbe8\"/><stop offset=\"1\" stop-color=\"#4f8aba\"/></radialGradient>\n</defs>\n<g stroke=\"#6aa4c8\" stroke-width=\"2.2\" stroke-linecap=\"round\" fill=\"none\"><path d=\"M 120,76 L 120,53.5\"/>\n<path d=\"M 91.07,95.87 L 67.6,86.85\"/>\n<path d=\"M 148.63,95.11 L 172.53,85.18\"/>\n<path d=\"M 95.75,126.32 L 71.56,145.59\"/>\n<path d=\"M 144.45,126.06 L 168.35,144.7\"/>\n<path d=\"M 120,138 L 120,173\"/></g>\n<circle cx=\"120\" cy=\"40\" r=\"12.5\" fill=\"none\" stroke=\"#85bad9\" stroke-width=\"2.4\"/>\n<circle cx=\"120\" cy=\"40\" r=\"7.2\" fill=\"url(#hub-node)\"/>\n<circle cx=\"55\" cy=\"82\" r=\"12.5\" fill=\"none\" stroke=\"#85bad9\" stroke-width=\"2.4\"/>\n<circle cx=\"55\" cy=\"82\" r=\"7.2\" fill=\"url(#hub-node)\"/>\n<circle cx=\"185\" cy=\"80\" r=\"12.5\" fill=\"none\" stroke=\"#85bad9\" stroke-width=\"2.4\"/>\n<circle cx=\"185\" cy=\"80\" r=\"7.2\" fill=\"url(#hub-node)\"/>\n<circle cx=\"61\" cy=\"154\" r=\"12.5\" fill=\"none\" stroke=\"#85bad9\" stroke-width=\"2.4\"/>\n<circle cx=\"61\" cy=\"154\" r=\"7.2\" fill=\"url(#hub-node)\"/>\n<circle cx=\"179\" cy=\"153\" r=\"12.5\" fill=\"none\" stroke=\"#85bad9\" stroke-width=\"2.4\"/>\n<circle cx=\"179\" cy=\"153\" r=\"7.2\" fill=\"url(#hub-node)\"/>\n\n<circle cx=\"120\" cy=\"107\" r=\"33\" fill=\"none\" stroke=\"#bfe0f0\" stroke-width=\"3\" opacity=\"0.35\"/>\n<circle cx=\"120\" cy=\"107\" r=\"31\" fill=\"url(#hub-disc)\" stroke=\"#aad7ec\" stroke-width=\"2.6\"/>\n<g fill=\"none\" stroke=\"#c6e9f7\" stroke-width=\"3\" stroke-linecap=\"round\">\n<path d=\"M 124.11,116.66 A 7,7 0 1 0 115.89,116.66 M 127.35,121.11 A 12.5,12.5 0 1 0 112.65,121.11 M 130.58,125.56 A 18,18 0 1 0 109.42,125.56 M 133.81,130.01 A 23.5,23.5 0 1 0 106.19,130.01\"/>\n<path d=\"M 123.76,112.37 A 4,4 0 1 0 116.24,112.37\"/>\n</g>\n</svg>"},
];
const state = { running: false, sortKey: null, sortDir: 'asc' };
// ---------------------------------------------------------------- settings
function getSettings() {
if (!extension_settings[MODULE_KEY] || typeof extension_settings[MODULE_KEY] !== 'object') {
extension_settings[MODULE_KEY] = {
endpoints: DEFAULT_ENDPOINTS.map((e) => ({ ...e })),
timeoutMs: DEFAULT_TIMEOUT_MS,
lastResults: [],
floatPos: null,
panelPos: null,
showFloatButton: true,
btnSize: 52,
panelWidth: 360,
panelHeight: 400,
iconTheme: 'auto',
display: { ...DEFAULT_DISPLAY },
};
}
const s = extension_settings[MODULE_KEY];
if (!Array.isArray(s.endpoints)) s.endpoints = DEFAULT_ENDPOINTS.map((e) => ({ ...e }));
if (typeof s.timeoutMs !== 'number' || s.timeoutMs < 1000) s.timeoutMs = DEFAULT_TIMEOUT_MS;
if (!Array.isArray(s.lastResults)) s.lastResults = [];
if (!s.floatPos || typeof s.floatPos !== 'object' || !Number.isFinite(s.floatPos.x) || !Number.isFinite(s.floatPos.y)) s.floatPos = null;
if (!s.panelPos || typeof s.panelPos !== 'object' || !Number.isFinite(s.panelPos.x) || !Number.isFinite(s.panelPos.y)) s.panelPos = null;
if (typeof s.showFloatButton !== 'boolean') s.showFloatButton = true;
if (typeof s.btnSize !== 'number' || s.btnSize < 36) s.btnSize = 52;
if (typeof s.panelWidth !== 'number' || s.panelWidth < 260) s.panelWidth = 360;
if (typeof s.panelHeight !== 'number' || s.panelHeight < 200) s.panelHeight = 400;
if (s.iconTheme === 'medieval') s.iconTheme = 'network';
if (typeof s.iconTheme !== 'string' || !ICON_THEMES.some((t) => t.id === s.iconTheme)) s.iconTheme = 'auto';
// v1.7: разово переводим всех на «Авто» — теперь она по-настоящему подстраивается под таверну
if (!s.autoThemeMigrated) { s.iconTheme = 'auto'; s.autoThemeMigrated = true; }
// v1.8: настройки отображения плавающей панели
if (!s.display || typeof s.display !== 'object' || Array.isArray(s.display)) s.display = {};
Object.keys(DEFAULT_DISPLAY).forEach((k) => { if (typeof s.display[k] !== 'boolean') s.display[k] = DEFAULT_DISPLAY[k]; });
// v1.8: группы + флаги видимости в панели; разово дописываем новые группы поставщиков
if (!s.v18GroupsMigrated) {
s.endpoints.forEach((e) => {
if (typeof e.inFloat !== 'boolean') e.inFloat = true;
let isLinkapi = false;
try {
const u = new URL(e.url || 'https://x.invalid');
const host = u.hostname.toLowerCase();
isLinkapi = host === 'linkapi.ai' || host === 'linkapi.pro' || host.endsWith('.linkapi.ai') || host.endsWith('.linkapi.pro');
// сначала дописываем /v1 к LinkApi — иначе дедупликация ниже не узнает дубль
if (isLinkapi && e.url && !u.pathname.startsWith('/v1')) { u.pathname = '/v1'; e.url = u.toString(); }
} catch (err) { /* невалидный URL — без группы */ }
if (typeof e.group !== 'string' || !e.group.trim()) e.group = isLinkapi ? 'LinkApi' : '';
});
const have = new Set(s.endpoints.map((e) => String(e.url || '').trim().toLowerCase()));
DEFAULT_ENDPOINTS.forEach((de) => {
if (!have.has(de.url.toLowerCase())) {
s.endpoints.push({ ...de });
s.lastResults.push(null);
}
});
s.v18GroupsMigrated = true;
console.log(`${MODULE_TITLE}: v1.8 — добавлены группы (LinkApi, DDtokens, OpenRouter, ElectronHub, ProxyApi)`);
}
return s;
}
/** Группа эндпоинта (пустая строка → «Без группы»). */
function groupName(e) { return (e && typeof e.group === 'string' && e.group.trim()) ? e.group.trim() : NO_GROUP; }
/** Список всех известных групп: из эндпоинтов + дефолтные. */
function knownGroups() {
const s = getSettings();
const set = new Set(DEFAULT_ENDPOINTS.map((e) => e.group));
s.endpoints.forEach((e) => { if (e && typeof e.group === 'string' && e.group.trim()) set.add(e.group.trim()); });
set.delete('');
return [...set];
}
/** Обновляет datalist подсказок групп в настройках. */
function updateGroupList() {
const dl = document.getElementById('ep_group_list');
if (!dl) return;
dl.innerHTML = knownGroups().map((g) => `<option value="${escapeHtml(g)}"></option>`).join('');
}
/** Автомиграция: дописываем /v1 к адресам LinkAPI в сохранённых настройках. */
function migrateEndpoints() {
const s = getSettings();
let changed = false;
s.endpoints.forEach((e) => {
if (!e.url) return;
try {
const u = new URL(e.url);
const host = u.hostname.toLowerCase();
const isLinkapi = host === 'linkapi.ai' || host === 'linkapi.pro'
|| host.endsWith('.linkapi.ai') || host.endsWith('.linkapi.pro');
if (isLinkapi && !u.pathname.startsWith('/v1')) {
u.pathname = '/v1';
e.url = u.toString();
changed = true;
}
} catch (err) { /* невалидный URL — пропускаем */ }
});
if (changed) {
saveSettingsDebounced();
console.log(`${MODULE_TITLE}: автообновление — добавлен /v1 к адресам LinkAPI`);
}
}
function escapeHtml(str) {
return String(str ?? '')
.replaceAll('&', '&amp;')
.replaceAll('<', '&lt;')
.replaceAll('>', '&gt;')
.replaceAll('"', '&quot;')
.replaceAll("'", '&#39;');
}
// -------------------------------------------------------------------- ping
async function pingEndpoint(url, timeoutMs) {
if (typeof location !== 'undefined' && location.protocol === 'https:' && url.toLowerCase().startsWith('http://')) {
return { alive: false, ms: null, error: 'mixed' };
}
const cacheBust = `${url}${url.includes('?') ? '&' : '?'}_ping=${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
const controller = new AbortController();
const timer = setTimeout(() => controller.abort(), timeoutMs);
const started = performance.now();
try {
await fetch(cacheBust, { mode: 'no-cors', cache: 'no-store', redirect: 'follow', signal: controller.signal });
return { alive: true, ms: Math.round(performance.now() - started), error: null };
} catch (err) {
const isTimeout = err && err.name === 'AbortError';
return { alive: false, ms: null, error: isTimeout ? 'timeout' : 'unreachable' };
} finally {
clearTimeout(timer);
}
}
/** Копирование текста в буфер: современный API + запасной способ для http. */
async function copyText(text) {
try {
if (navigator.clipboard && window.isSecureContext) {
await navigator.clipboard.writeText(text);
return true;
}
} catch (e) { /* уходим в запасной способ */ }
try {
const ta = document.createElement('textarea');
ta.value = text;
ta.setAttribute('readonly', '');
ta.style.position = 'fixed';
ta.style.top = '-1000px';
ta.style.opacity = '0';
document.body.appendChild(ta);
ta.focus();
ta.select();
const ok = document.execCommand('copy');
ta.remove();
return ok;
} catch (e) {
return false;
}
}
/** Клик по копирке: копирует URL и даёт подсветку. */
async function doCopy(i, btn) {
const s = getSettings();
const e = s.endpoints[i];
const url = e ? String(e.url || '').trim() : '';
if (!url) { btn.title = 'Нет URL — сначала впиши адрес'; return; }
const ok = await copyText(url);
if (ok) {
const prev = btn.title;
btn.classList.add('ep-copied');
btn.title = 'Скопировано ✓';
setTimeout(() => { btn.classList.remove('ep-copied'); btn.title = prev; }, 1500);
} else {
btn.title = 'Не удалось скопировать';
setTimeout(() => { btn.title = url; }, 1500);
}
}
// ---------------------------------------------------------------------- ui
function statusHtml(result) {
if (!result) return '<span class="ep-muted">—</span>';
if (result.checking) return '<span class="ep-checking">проверяю…</span>';
if (result.alive) {
const cls = result.ms <= LATENCY_FAST ? 'ep-fast' : (result.ms <= LATENCY_SLOW ? 'ep-mid' : 'ep-slow');
return `<span class="${cls}">${result.ms} мс</span>`;
}
switch (result.error) {
case 'timeout': return '<span class="ep-dead">нет ответа (таймаут)</span>';
case 'mixed': return '<span class="ep-dead">заблокирован (http на https)</span>';
case 'nourl': return '<span class="ep-muted">нет URL</span>';
default: return '<span class="ep-dead">не отвечает</span>';
}
}
function setStatusCells(i, result) {
[`ep_status_${i}`, `ep_float_status_${i}`].forEach((id) => {
const cell = document.getElementById(id);
if (cell) cell.innerHTML = statusHtml(result);
});
}
function getSortedIndices() {
const s = getSettings();
const indices = s.endpoints.map((_, i) => i);
if (!state.sortKey) return indices;
const dir = state.sortDir === 'asc' ? 1 : -1;
indices.sort((a, b) => {
const ea = s.endpoints[a], eb = s.endpoints[b], ra = s.lastResults[a], rb = s.lastResults[b];
let va, vb;
if (state.sortKey === 'name') {
va = (ea.name || '').toLowerCase(); vb = (eb.name || '').toLowerCase();
return va < vb ? -dir : va > vb ? dir : 0;
}
if (state.sortKey === 'url') {
va = (ea.url || '').toLowerCase(); vb = (eb.url || '').toLowerCase();
return va < vb ? -dir : va > vb ? dir : 0;
}
if (state.sortKey === 'status') {
va = ra ? (ra.alive ? 1 : 0) : -1; vb = rb ? (rb.alive ? 1 : 0) : -1;
if (va !== vb) return (vb - va) * dir;
va = ra && ra.alive ? ra.ms : Infinity; vb = rb && rb.alive ? rb.ms : Infinity;
return (va - vb) * dir;
}
return 0;
});
return indices;
}
function updateSortIndicators() {
document.querySelectorAll('#ep_settings th[data-sort]').forEach((th) => {
const indicator = th.querySelector('.ep-sort-indicator');
if (!indicator) return;
indicator.textContent = th.dataset.sort === state.sortKey ? (state.sortDir === 'asc' ? '▲' : '▼') : '';
});
}
function renderRows() {
const s = getSettings();
const body = document.getElementById('ep_body');
if (!body) return;
body.innerHTML = '';
let lastGroup = null;
getSortedIndices().forEach((i) => {
const endpoint = s.endpoints[i];
const g = groupName(endpoint);
if (g !== lastGroup) {
lastGroup = g;
const gh = document.createElement('tr');
gh.className = 'ep-group-row';
gh.innerHTML = `<td colspan="7"><span class="ep-group-name">${escapeHtml(g)}</span></td>`;
body.appendChild(gh);
}
const tr = document.createElement('tr');
tr.innerHTML = `<td><input class="ep-input text_pole ep-name" data-i="${i}" placeholder="Название" title="${escapeHtml(endpoint.name)}" value="${escapeHtml(endpoint.name)}"></td><td><input class="ep-input text_pole ep-url" data-i="${i}" placeholder="https://…" title="${escapeHtml(endpoint.url)}" value="${escapeHtml(endpoint.url)}"></td><td><input class="ep-input text_pole ep-group" data-i="${i}" list="ep_group_list" placeholder="Группа" title="Группа (например: LinkApi) — эндпоинты с одной группой идут вместе" value="${escapeHtml(endpoint.group || '')}"></td><td class="ep-status" id="ep_status_${i}">${statusHtml(s.lastResults[i] ?? null)}</td><td class="ep-td-float"><input type="checkbox" class="ep-infloat" data-i="${i}"${endpoint.inFloat === false ? '' : ' checked'} title="Показывать в плавающей панели (снимите галочку — эндпоинт останется только здесь, в настройках)"></td><td class="ep-td-ping"><div class="ep-ping-one" data-ping="${i}" title="Пингануть только этот эндпоинт">${PING_SVG}</div></td><td class="ep-td-del"><div class="ep-del menu_button" data-i="${i}" title="Удалить">✕</div></td>`;
body.appendChild(tr);
});
updateGroupList();
}
function renderFloatRows() {
const body = document.getElementById('ep_float_body');
if (!body) return;
const s = getSettings();
const d = s.display;
const indices = getSortedIndices().filter((i) => s.endpoints[i] && s.endpoints[i].inFloat !== false);
if (!indices.length) {
body.innerHTML = '<tr><td class="ep-empty" style="padding:14px 6px;text-align:center">В панели не видно ни одного эндпоинта — включите их в настройках расширения (колонка «Панель»)</td></tr>';
return;
}
let html = '';
let lastGroup = null;
indices.forEach((i) => {
const e = s.endpoints[i];
const url = String(e.url || '').trim();
const g = groupName(e);
if (d.groups && g !== lastGroup) {
lastGroup = g;
html += `<tr class="ep-group-row"><td colspan="4">${escapeHtml(g)}</td></tr>`;
}
const nameText = escapeHtml(e.name || e.url || '—');
const nameCell = d.url
? `<td class="ep-fname"><div class="ep-fname-text" title="${nameText}">${nameText}</div><div class="ep-furl" title="${escapeHtml(url)}">${escapeHtml(url || 'нет URL')}</div></td>`
: `<td class="ep-fname" title="${nameText}">${nameText}</td>`;
const statusCell = d.status ? `<td class="ep-status" id="ep_float_status_${i}">${statusHtml(s.lastResults[i] ?? null)}</td>` : '';
const copyCell = d.copy ? `<td class="ep-td-copy"><div class="ep-copy" data-copy="${i}" title="${url ? escapeHtml(url) : 'Нет URL для копирования'}">${COPY_SVG}</div></td>` : '';
const pingCell = d.singlePing ? `<td class="ep-td-ping"><div class="ep-ping-one" data-ping="${i}" title="Пингануть только этот эндпоинт">${PING_SVG}</div></td>` : '';
html += `<tr>${nameCell}${statusCell}${copyCell}${pingCell}</tr>`;
});
body.innerHTML = html;
}
function renderSummary(results) {
const s = getSettings();
const buildText = (filter) => {
const filtered = results.filter((r, i) => filter(i));
if (!filtered.length || !filtered.some((r) => r)) return 'Ещё не проверялось — нажмите «Пинг»';
const total = filtered.length;
const alive = filtered.filter((r) => r && r.alive);
const lastAt = Math.max(...filtered.map((r) => (r && r.at) || 0));
const timePart = lastAt ? ` · проверено в ${new Date(lastAt).toLocaleTimeString('ru-RU')}` : '';
if (!alive.length) return `Живых: 0/${total} — ни один эндпоинт не ответил${timePart}`;
const avg = Math.round(alive.reduce((sum, r) => sum + (r.ms || 0), 0) / alive.length);
const best = alive.reduce((a, b) => ((a.ms || 0) <= (b.ms || 0) ? a : b));
const bestName = s.endpoints[results.indexOf(best)]?.name || best.url || '—';
return `Живых: ${alive.length}/${total} · средний: ${avg} мс · лучший: ${bestName} (${best.ms} мс)${timePart}`;
};
const setText = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
setText('ep_summary', buildText(() => true));
setText('ep_float_summary', buildText((i) => s.endpoints[i] && s.endpoints[i].inFloat !== false));
}
function onEndpointInput(ev) {
const input = ev.target.closest('input.ep-input');
if (!input) return;
const i = Number(input.dataset.i);
const s = getSettings();
if (!s.endpoints[i]) return;
if (input.classList.contains('ep-name')) s.endpoints[i].name = input.value;
else if (input.classList.contains('ep-url')) s.endpoints[i].url = input.value;
else if (input.classList.contains('ep-group')) { s.endpoints[i].group = input.value.trim(); updateGroupList(); }
saveSettingsDebounced();
}
function onRowClick(ev) {
const ping = ev.target.closest('.ep-ping-one');
if (ping) { runSinglePing(Number(ping.dataset.ping)); return; }
const del = ev.target.closest('.ep-del');
if (!del) return;
const i = Number(del.dataset.i);
const s = getSettings();
if (!s.endpoints[i]) return;
s.endpoints.splice(i, 1);
s.lastResults.splice(i, 1);
saveSettingsDebounced();
renderRows();
renderFloatRows();
renderSummary(s.lastResults);
}
function addEndpoint() {
const s = getSettings();
const lastGroup = s.endpoints.length ? (s.endpoints[s.endpoints.length - 1].group || '') : '';
s.endpoints.push({ name: '', url: '', group: lastGroup, inFloat: true });
s.lastResults.push(null);
saveSettingsDebounced();
renderRows();
renderFloatRows();
renderSummary(s.lastResults);
const inputs = document.querySelectorAll('#ep_body input.ep-url');
const last = inputs[inputs.length - 1];
if (last) { last.focus(); try { last.scrollIntoView({ block: 'nearest' }); } catch { /* noop */ } }
}
function resetEndpoints() {
if (!confirm('Сбросить список эндпоинтов к заводским настройкам?\nТекущие результаты пинга тоже будут очищены.')) return;
const s = getSettings();
s.endpoints = DEFAULT_ENDPOINTS.map((e) => ({ ...e }));
s.lastResults = [];
saveSettingsDebounced();
renderRows();
renderFloatRows();
renderSummary(s.lastResults);
}
function setRowPingBusy(i, busy) { document.querySelectorAll(`.ep-ping-one[data-ping="${i}"]`).forEach((b) => b.classList.toggle('ep-ping-busy', busy)); }
function setAllPingBusy(busy) { document.querySelectorAll('.ep-ping-one').forEach((b) => b.classList.toggle('ep-ping-busy', busy)); }
const singleRunning = new Set();
async function runSinglePing(i) {
if (state.running || singleRunning.has(i)) return;
const s = getSettings();
const e = s.endpoints[i];
if (!e) return;
singleRunning.add(i);
setStatusCells(i, { checking: true });
setRowPingBusy(i, true);
const url = String(e.url || '').trim();
const result = url ? await pingEndpoint(url, s.timeoutMs) : { alive: false, ms: null, error: 'nourl' };
const results = s.lastResults;
while (results.length < s.endpoints.length) results.push(null);
results[i] = { ...result, at: Date.now() };
setStatusCells(i, result);
setRowPingBusy(i, false);
singleRunning.delete(i);
saveSettingsDebounced();
renderSummary(results);
}
async function runPing() {
const s = getSettings();
if (state.running) return;
state.running = true;
const buttons = ['ep_ping', 'ep_float_ping'].map((id) => document.getElementById(id)).filter(Boolean);
buttons.forEach((b) => { b.disabled = true; b.textContent = 'Пинг…'; });
const floatBtn = document.getElementById('ep_float_btn');
floatBtn?.classList.add('ep-busy');
const results = s.lastResults.slice(0, s.endpoints.length);
while (results.length < s.endpoints.length) results.push(null);
s.lastResults = results;
s.endpoints.forEach((e, i) => setStatusCells(i, { checking: true }));
setAllPingBusy(true);
await Promise.all(s.endpoints.map(async (e, i) => {
const url = String(e.url || '').trim();
const result = url ? await pingEndpoint(url, s.timeoutMs) : { alive: false, ms: null, error: 'nourl' };
results[i] = { ...result, at: Date.now() };
setStatusCells(i, result);
}));
saveSettingsDebounced();
renderSummary(results);
buttons.forEach((b) => { b.disabled = false; b.textContent = 'Пинг'; });
floatBtn?.classList.remove('ep-busy');
setAllPingBusy(false);
state.running = false;
}
// ------------------------------------------------ плавающая кнопка и панель
function applyFloatPos() {
const btn = document.getElementById('ep_float_btn');
if (!btn) return;
const s = getSettings();
const w = btn.offsetWidth || 52;
const h = btn.offsetHeight || 52;
let x = s.floatPos ? s.floatPos.x : window.innerWidth - w - 24;
let y = s.floatPos ? s.floatPos.y : Math.round(window.innerHeight * 0.30);
x = Math.min(Math.max(8, x), window.innerWidth - w - 8);
y = Math.min(Math.max(8, y), window.innerHeight - h - 8);
btn.style.left = `${x}px`;
btn.style.top = `${y}px`;
}
function clampFloatPos() {
const s = getSettings();
if (!s.floatPos) return;
const btn = document.getElementById('ep_float_btn');
if (!btn) return;
const w = btn.offsetWidth || 52;
const h = btn.offsetHeight || 52;
s.floatPos.x = Math.min(Math.max(8, s.floatPos.x), window.innerWidth - w - 8);
s.floatPos.y = Math.min(Math.max(8, s.floatPos.y), window.innerHeight - h - 8);
}
function clampFloatPanel() {
const panel = document.getElementById('ep_float_panel');
if (!panel || panel.style.display === 'none') return;
const s = getSettings();
const pw = panel.offsetWidth || s.panelWidth;
const ph = panel.offsetHeight || s.panelHeight;
const x = Math.min(Math.max(8, parseFloat(panel.style.left) || 8), window.innerWidth - pw - 8);
const y = Math.min(Math.max(8, parseFloat(panel.style.top) || 8), window.innerHeight - ph - 8);
panel.style.left = `${x}px`;
panel.style.top = `${y}px`;
s.panelPos = { x, y };
}
function closeFloatPanel() {
const panel = document.getElementById('ep_float_panel');
if (panel) panel.style.display = 'none';
}
function toggleFloatPanel() {
const panel = document.getElementById('ep_float_panel');
const btn = document.getElementById('ep_float_btn');
if (!panel || !btn) return;
if (panel.style.display !== 'none') { closeFloatPanel(); return; }
renderFloatRows();
renderSummary(getSettings().lastResults);
panel.style.display = 'flex';
panel.style.visibility = 'hidden';
const s = getSettings();
const pw = panel.offsetWidth || s.panelWidth;
const ph = panel.offsetHeight || s.panelHeight;
let x, y;
if (s.panelPos) {
x = s.panelPos.x;
y = s.panelPos.y;
} else {
const br = btn.getBoundingClientRect();
x = br.left + br.width / 2 - pw / 2;
y = br.bottom + 10;
if (y + ph > window.innerHeight - 8) y = Math.max(8, br.top - ph - 10);
}
x = Math.min(Math.max(8, x), window.innerWidth - pw - 8);
y = Math.min(Math.max(8, y), window.innerHeight - ph - 8);
s.panelPos = { x, y };
panel.style.left = `${x}px`;
panel.style.top = `${y}px`;
panel.style.visibility = 'visible';
}
function wireFloatDrag() {
const btn = document.getElementById('ep_float_btn');
if (!btn) return;
const drag = { active: false, moved: false, sx: 0, sy: 0, bx: 0, by: 0, pid: undefined };
btn.addEventListener('pointerdown', (ev) => {
if (ev.pointerType === 'mouse' && ev.button !== 0) return;
drag.active = true; drag.moved = false;
drag.sx = ev.clientX; drag.sy = ev.clientY;
const rect = btn.getBoundingClientRect();
drag.bx = rect.left; drag.by = rect.top; drag.pid = ev.pointerId;
try { btn.setPointerCapture?.(ev.pointerId); } catch { /* noop */ }
});
btn.addEventListener('pointermove', (ev) => {
if (!drag.active || ev.pointerId !== drag.pid) return;
const dx = ev.clientX - drag.sx;
const dy = ev.clientY - drag.sy;
if (!drag.moved && Math.hypot(dx, dy) > 5) drag.moved = true;
if (!drag.moved) return;
ev.preventDefault();
const s = getSettings();
s.floatPos = { x: drag.bx + dx, y: drag.by + dy };
applyFloatPos();
});
btn.addEventListener('pointerup', (ev) => {
if (ev.pointerId !== drag.pid) return;
drag.active = false;
if (drag.moved) { clampFloatPos(); applyFloatPos(); saveSettingsDebounced(); }
else { toggleFloatPanel(); }
});
btn.addEventListener('pointercancel', () => { drag.active = false; });
}
/** Перетаскивание плавающей панели за заголовок. */
function wirePanelDrag() {
const panel = document.getElementById('ep_float_panel');
const header = panel?.querySelector('.ep-float-header');
if (!panel || !header) return;
const drag = { active: false, sx: 0, sy: 0, px: 0, py: 0, pid: undefined };
header.addEventListener('pointerdown', (ev) => {
if (ev.pointerType === 'mouse' && ev.button !== 0) return;
if (ev.target.closest('.ep-float-close')) return;
drag.active = true;
drag.sx = ev.clientX; drag.sy = ev.clientY;
drag.px = parseFloat(panel.style.left) || 0; drag.py = parseFloat(panel.style.top) || 0;
drag.pid = ev.pointerId;
try { header.setPointerCapture?.(ev.pointerId); } catch { /* noop */ }
document.body.style.userSelect = 'none';
});
header.addEventListener('pointermove', (ev) => {
if (!drag.active || ev.pointerId !== drag.pid) return;
ev.preventDefault();
const s = getSettings();
s.panelPos = { x: drag.px + ev.clientX - drag.sx, y: drag.py + ev.clientY - drag.sy };
panel.style.left = `${s.panelPos.x}px`;
panel.style.top = `${s.panelPos.y}px`;
});
const endDrag = (ev) => {
if (drag.pid !== undefined && ev.pointerId !== drag.pid) return;
drag.active = false; drag.pid = undefined;
document.body.style.userSelect = '';
clampFloatPanel();
saveSettingsDebounced();
};
header.addEventListener('pointerup', endDrag);
header.addEventListener('pointercancel', endDrag);
}
/** Ресайз плавающей панели мышкой за правый нижний угол. */
function wirePanelResize() {
const panel = document.getElementById('ep_float_panel');
const handle = panel?.querySelector('.ep-resize-handle');
if (!panel || !handle) return;
let isResizing = false, startX, startY, startW, startH;
const onMouseDown = (e) => {
isResizing = true;
startX = e.clientX; startY = e.clientY;
startW = panel.offsetWidth; startH = panel.offsetHeight;
document.body.style.userSelect = 'none';
document.addEventListener('mousemove', onMouseMove);
document.addEventListener('mouseup', onMouseUp);
e.preventDefault();
};
const onMouseMove = (e) => {
if (!isResizing) return;
const s = getSettings();
const newW = Math.min(800, Math.max(260, startW + e.clientX - startX));
const newH = Math.min(800, Math.max(200, startH + e.clientY - startY));
panel.style.width = `${newW}px`;
panel.style.height = `${newH}px`;
s.panelWidth = newW;
s.panelHeight = newH;
};
const onMouseUp = () => {
isResizing = false;
document.body.style.userSelect = '';
document.removeEventListener('mousemove', onMouseMove);
document.removeEventListener('mouseup', onMouseUp);
clampFloatPanel();
saveSettingsDebounced();
};
handle.addEventListener('mousedown', onMouseDown);
}
function createFloatUI() {
if (document.getElementById('ep_float_btn')) return;
const btn = document.createElement('div');
btn.id = 'ep_float_btn';
btn.title = "Mallean's Pinger — нажмите, чтобы открыть; потяните, чтобы переместить";
document.body.appendChild(btn);
applyTheme();
const panel = document.createElement('div');
panel.id = 'ep_float_panel';
panel.style.display = 'none';
panel.innerHTML = `
<div class="ep-float-header">
<span><i class="fa-solid fa-satellite-dish"></i>&nbsp; Mallean's Pinger</span>
<div class="ep-float-close" id="ep_float_close" title="Закрыть">✕</div>
</div>
<div class="ep-float-controls">
<button id="ep_float_ping" class="menu_button" title="Проверить все эндпоинты">Пинг</button>
<span id="ep_float_summary" class="ep-float-summary"></span>
</div>
<div class="ep-float-scroll">
<table class="ep-table ep-readonly"><tbody id="ep_float_body"></tbody></table>
</div>
<div class="ep-float-footer">
${SIZE_CONTROLS_HTML}
<div class="ep-theme-row" id="ep_theme_row"></div>
</div>
<div class="ep-resize-handle" title="Тяните для изменения размера"></div>`;
document.body.appendChild(panel);
applyTheme();
document.getElementById('ep_float_close').addEventListener('click', closeFloatPanel);
document.getElementById('ep_float_ping').addEventListener('click', runPing);
document.getElementById('ep_float_body').addEventListener('click', (ev) => {
const ping = ev.target.closest('.ep-ping-one');
if (ping) { runSinglePing(Number(ping.dataset.ping)); return; }
const copy = ev.target.closest('.ep-copy');
if (copy) doCopy(Number(copy.dataset.copy), copy);
});
wireCustomControls(panel);
wireFloatDrag();
wirePanelDrag();
wirePanelResize();
applySizes();
updateSizeVals();
renderThemeRows();
renderFloatRows();
renderSummary(getSettings().lastResults);
applyDisplay();
}
function removeFloatUI() {
document.getElementById('ep_float_btn')?.remove();
document.getElementById('ep_float_panel')?.remove();
}
/** Применяет настройки отображения к плавающей панели:
* скрывает/показывает кнопку «Пинг», сводку, футер и перерисовывает
* строки (колонки и группы зависят от display). */
function applyDisplay() {
const s = getSettings();
const d = s.display;
const panel = document.getElementById('ep_float_panel');
if (!panel) return;
const show = (sel, on) => { const el = panel.querySelector(sel); if (el) el.style.display = on ? '' : 'none'; };
show('.ep-float-controls', d.pingButton || d.summary);
show('#ep_float_ping', d.pingButton);
show('#ep_float_summary', d.summary);
show('.ep-float-footer', d.footer);
show('.ep-float-scroll', true);
renderFloatRows();
}
// ---------------------------------------------- темы значка и размеры
/** Уникальные id для каждого экземпляра SVG (градиенты и use-ссылки),
чтобы несколько копий иконки в DOM не конфликтовали. */
function instantiateSvg(svg, uid) {
return svg
.replace(/id="([^"]+)"/g, (m, id) => `id="${id}-${uid}"`)
.replace(/url\(#([^)]+)\)/g, (m, id) => `url(#${id}-${uid})`)
.replace(/href="#([^"]+)"/g, (m, id) => `href="#${id}-${uid}"`);
}
function getTheme() {
const s = getSettings();
return ICON_THEMES.find((t) => t.id === s.iconTheme) || ICON_THEMES[0];
}
function applyTheme() {
const t = getTheme();
const isAuto = t.id === 'auto';
const btn = document.getElementById('ep_float_btn');
const panel = document.getElementById('ep_float_panel');
const settingsBlock = document.getElementById('ep_settings');
[btn, panel, settingsBlock].forEach((el) => { if (el) el.classList.toggle('ep-theme-auto', isAuto); });
if (btn) {
btn.style.background = t.badge;
btn.style.borderColor = t.ring;
btn.style.color = t.color;
btn.style.setProperty('--ep-glow', t.glow);
btn.style.setProperty('--ep-shadow', t.shadow);
btn.style.setProperty('--ep-shadow-strong', t.shadowStrong);
btn.innerHTML = instantiateSvg(t.svg, 'btn');
}
if (panel) Object.entries(t.panel).forEach(([key, value]) => panel.style.setProperty(`--ep-panel-${key}`, value));
Object.entries(t.ui || {}).forEach(([key, value]) => document.documentElement.style.setProperty(`--ep-ui-${key}`, value));
// «Авто»: живое стекло — все цвета через var(--SmartTheme*) пересчитываются
// сами при смене темы таверны, blur берём силой самой таверны (как у чата).
const blur = 'blur(var(--SmartThemeBlurStrength, 10px))';
if (btn) { btn.style.backdropFilter = isAuto ? blur : ''; btn.style.setProperty('-webkit-backdrop-filter', isAuto ? blur : ''); }
if (panel) { panel.style.backdropFilter = isAuto ? blur : ''; panel.style.setProperty('-webkit-backdrop-filter', isAuto ? blur : ''); }
}
function applySizes() {
const s = getSettings();
const btn = document.getElementById('ep_float_btn');
if (btn) { btn.style.width = `${s.btnSize}px`; btn.style.height = `${s.btnSize}px`; }
const panel = document.getElementById('ep_float_panel');
if (panel) {
panel.style.width = `${Math.min(s.panelWidth, (typeof window !== 'undefined' ? window.innerWidth : 1280) - 16)}px`;
panel.style.height = `${s.panelHeight}px`;
}
applyFloatPos();
}
function updateSizeVals() {
const s = getSettings();
document.querySelectorAll('.ep-size-val-btn').forEach((el) => { el.textContent = s.btnSize; });
}
function renderThemeRows() {
const s = getSettings();
// ВАЖНО: border-radius/padding/размер задаём INLINE с !important —
// только inline !important гарантированно перебивает глобальные стили темы ST.
const swatchStyle = 'border-radius:50%!important;box-sizing:border-box!important;padding:2px!important;width:30px!important;height:30px!important;min-width:30px!important;min-height:30px!important;display:flex!important;align-items:center!important;justify-content:center!important;overflow:hidden!important;flex-shrink:0!important;';
const html = (rowId) => ICON_THEMES.map((t) =>
`<div class="ep-swatch${t.id === s.iconTheme ? ' ep-swatch-active' : ''}" data-theme="${t.id}" title="${t.label}" style="background:${t.badge};border-color:${t.ring};${swatchStyle}">${instantiateSvg(t.svg, `sw-${t.id}-${rowId}`)}</div>`).join('');
['ep_theme_row', 'ep_theme_row_ext'].forEach((id) => {
const el = document.getElementById(id);
if (el) el.innerHTML = html(id);
});
}
function changeSize(kind, dir) {
const s = getSettings();
if (kind === 'btn') s.btnSize = Math.min(96, Math.max(36, s.btnSize + dir * 4));
applySizes();
updateSizeVals();
saveSettingsDebounced();
}
function setTheme(id) {
if (!ICON_THEMES.some((t) => t.id === id)) return;
const s = getSettings();
s.iconTheme = id;
applyTheme();
renderThemeRows();
saveSettingsDebounced();
}
function wireCustomControls(container) {
container.addEventListener('click', (ev) => {
const step = ev.target.closest('.ep-stepper');
if (step) { changeSize(step.dataset.size, Number(step.dataset.dir)); return; }
const swatch = ev.target.closest('.ep-swatch');
if (swatch) setTheme(swatch.dataset.theme);
});
}
function wireSortHeaders() {
document.querySelectorAll('#ep_settings th[data-sort]').forEach((th) => {
th.addEventListener('click', () => {
const key = th.dataset.sort;
if (state.sortKey === key) state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
else { state.sortKey = key; state.sortDir = 'asc'; }
renderRows();
updateSortIndicators();
});
});
}
const SIZE_CONTROLS_HTML = `<div class="ep-size-row">
<span class="ep-size-label">Кнопка</span>
<div class="ep-stepper" data-size="btn" data-dir="-1" title="Уменьшить кнопку">−</div>
<div class="ep-size-val ep-size-val-btn">52</div>
<div class="ep-stepper" data-size="btn" data-dir="1" title="Увеличить кнопку">+</div>
</div>`;
const DISPLAY_CONTROLS_HTML = `<div class="ep-display-title">Отображение плавающей панели</div>
<label class="ep-display-label" title="Заголовки групп в панели"><input type="checkbox" data-display="groups"> Группы</label>
<label class="ep-display-label" title="URL под названием каждого эндпоинта"><input type="checkbox" data-display="url"> URL</label>
<label class="ep-display-label" title="Колонка задержки и статуса"><input type="checkbox" data-display="status"> Задержка</label>
<label class="ep-display-label" title="Кнопка копирования URL"><input type="checkbox" data-display="copy"> Копирка</label>
<label class="ep-display-label" title="Кнопка одиночного пинга в строке"><input type="checkbox" data-display="singlePing"> Одиночный пинг</label>
<label class="ep-display-label" title="Строка «Живых: … · средний: …»"><input type="checkbox" data-display="summary"> Сводка</label>
<label class="ep-display-label" title="Кнопка «Пинг» в панели"><input type="checkbox" data-display="pingButton"> Кнопка «Пинг»</label>
<label class="ep-display-label" title="Низ панели: размер кнопки и свотчи тем"><input type="checkbox" data-display="footer"> Футер (размер и темы)</label>
<div class="ep-display-note">Эндпоинты, скрытые из панели (колонка «Панель» без галочки), всегда доступны в этом списке — здесь полные данные, панель показывает только то, что включено.</div>`;
// ------------------------------------------------------------------ build
function buildUI() {
if (document.getElementById('ep_settings')) return;
const host = document.getElementById('extensions_settings2') || document.getElementById('extensions_settings');
if (!host) { console.warn(`${MODULE_TITLE}: не найдена панель расширений`); return; }
migrateEndpoints();
const s = getSettings();
const wrap = document.createElement('div');
wrap.id = 'ep_settings';
wrap.className = 'ep';
wrap.innerHTML = `<div class="inline-drawer"><div class="inline-drawer-toggle inline-drawer-header"><b>${MODULE_TITLE}</b><div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div></div><div class="inline-drawer-content"><div class="ep-controls"><button id="ep_ping" class="menu_button" title="Проверить все эндпоинты из списка">Пинг</button><button id="ep_add" class="menu_button" title="Добавить эндпоинт">+ Добавить</button><button id="ep_reset" class="menu_button" title="Сбросить список к заводским настройкам">Сбросить</button><label class="ep-timeout" title="Сколько ждать ответа, прежде чем считать эндпоинт мёртвым">Таймаут <input id="ep_timeout" class="text_pole" type="number" min="1000" max="30000" step="500"> мс</label><label class="ep-float-toggle" title="Показывать плавающую кнопку поверх интерфейса (можно перетаскивать)"><input type="checkbox" id="ep_showfloat"> Плавающая кнопка</label></div><datalist id="ep_group_list"></datalist><table class="ep-table"><thead><tr><th data-sort="name" style="width:22%">Название <span class="ep-sort-indicator"></span></th><th data-sort="url">URL <span class="ep-sort-indicator"></span></th><th style="width:13%">Группа</th><th data-sort="status" style="width:16%">Статус <span class="ep-sort-indicator"></span></th><th style="width:44px" title="Показывать эндпоинт в плавающей панели — без галочки он виден только в этих настройках">Панель</th><th style="width:30px"></th><th style="width:30px"></th></tr></thead><tbody id="ep_body"></tbody></table><div id="ep_summary" class="ep-summary"></div><div class="ep-display-block">${DISPLAY_CONTROLS_HTML}</div><div class="ep-custom-block">${SIZE_CONTROLS_HTML}<div class="ep-theme-row" id="ep_theme_row_ext"></div></div><div class="ep-hint">Пинг выполняется из вашего браузера. Значения могут отличаться от серверных проверок.</div></div></div>`;
host.appendChild(wrap);
const timeoutInput = document.getElementById('ep_timeout');
timeoutInput.value = s.timeoutMs;
timeoutInput.addEventListener('change', () => {
const st = getSettings();
const v = Number(timeoutInput.value);
st.timeoutMs = Number.isFinite(v) && v >= 1000 ? Math.min(v, 30000) : DEFAULT_TIMEOUT_MS;
timeoutInput.value = st.timeoutMs;
saveSettingsDebounced();
});
document.getElementById('ep_ping').addEventListener('click', runPing);
document.getElementById('ep_add').addEventListener('click', addEndpoint);
document.getElementById('ep_reset').addEventListener('click', resetEndpoints);
document.getElementById('ep_body').addEventListener('input', onEndpointInput);
document.getElementById('ep_body').addEventListener('click', onRowClick);
document.getElementById('ep_body').addEventListener('change', (ev) => {
const cb = ev.target.closest('input.ep-infloat');
if (!cb) return;
const st = getSettings();
const i = Number(cb.dataset.i);
if (!st.endpoints[i]) return;
st.endpoints[i].inFloat = cb.checked;
saveSettingsDebounced();
renderFloatRows();
renderSummary(st.lastResults);
});
wrap.querySelectorAll('input[data-display]').forEach((ch) => {
const key = ch.dataset.display;
ch.checked = s.display[key] !== false;
ch.addEventListener('change', () => {
const st = getSettings();
st.display[key] = ch.checked;
saveSettingsDebounced();
applyDisplay();
});
});
const floatToggle = document.getElementById('ep_showfloat');
floatToggle.checked = s.showFloatButton;
floatToggle.addEventListener('change', () => {
const st = getSettings();
st.showFloatButton = floatToggle.checked;
saveSettingsDebounced();
if (st.showFloatButton) createFloatUI();
else removeFloatUI();
});
window.addEventListener('resize', () => { applyFloatPos(); clampFloatPanel(); });
renderRows();
renderSummary(s.lastResults);
updateSizeVals();
renderThemeRows();
wireCustomControls(wrap);
wireSortHeaders();
updateSortIndicators();
applyTheme();
if (s.showFloatButton) createFloatUI();
}
// ------------------------------------------------------------------ start
if (typeof jQuery === 'function') {
jQuery(buildUI);
} else if (document.readyState === 'loading') {
document.addEventListener('DOMContentLoaded', buildUI);
} else {
buildUI();
}
console.log(`${MODULE_TITLE}: загружен (v1.8.0 — группы поставщиков + настройки отображения плавающей панели)`);