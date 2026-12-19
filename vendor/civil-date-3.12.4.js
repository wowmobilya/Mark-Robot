/*! Calendar arithmetic adapted and bundled from https://github.com/adobe/react-spectrum @internationalized/date 3.12.4. Copyright 2020 Adobe. All rights reserved. Modified for WOW calendar month grids.
                                 Apache License
                           Version 2.0, January 2004
                        http://www.apache.org/licenses/

   TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION

   1. Definitions.

      "License" shall mean the terms and conditions for use, reproduction,
      and distribution as defined by Sections 1 through 9 of this document.

      "Licensor" shall mean the copyright owner or entity authorized by
      the copyright owner that is granting the License.

      "Legal Entity" shall mean the union of the acting entity and all
      other entities that control, are controlled by, or are under common
      control with that entity. For the purposes of this definition,
      "control" means (i) the power, direct or indirect, to cause the
      direction or management of such entity, whether by contract or
      otherwise, or (ii) ownership of fifty percent (50%) or more of the
      outstanding shares, or (iii) beneficial ownership of such entity.

      "You" (or "Your") shall mean an individual or Legal Entity
      exercising permissions granted by this License.

      "Source" form shall mean the preferred form for making modifications,
      including but not limited to software source code, documentation
      source, and configuration files.

      "Object" form shall mean any form resulting from mechanical
      transformation or translation of a Source form, including but
      not limited to compiled object code, generated documentation,
      and conversions to other media types.

      "Work" shall mean the work of authorship, whether in Source or
      Object form, made available under the License, as indicated by a
      copyright notice that is included in or attached to the work
      (an example is provided in the Appendix below).

      "Derivative Works" shall mean any work, whether in Source or Object
      form, that is based on (or derived from) the Work and for which the
      editorial revisions, annotations, elaborations, or other modifications
      represent, as a whole, an original work of authorship. For the purposes
      of this License, Derivative Works shall not include works that remain
      separable from, or merely link (or bind by name) to the interfaces of,
      the Work and Derivative Works thereof.

      "Contribution" shall mean any work of authorship, including
      the original version of the Work and any modifications or additions
      to that Work or Derivative Works thereof, that is intentionally
      submitted to Licensor for inclusion in the Work by the copyright owner
      or by an individual or Legal Entity authorized to submit on behalf of
      the copyright owner. For the purposes of this definition, "submitted"
      means any form of electronic, verbal, or written communication sent
      to the Licensor or its representatives, including but not limited to
      communication on electronic mailing lists, source code control systems,
      and issue tracking systems that are managed by, or on behalf of, the
      Licensor for the purpose of discussing and improving the Work, but
      excluding communication that is conspicuously marked or otherwise
      designated in writing by the copyright owner as "Not a Contribution."

      "Contributor" shall mean Licensor and any individual or Legal Entity
      on behalf of whom a Contribution has been received by Licensor and
      subsequently incorporated within the Work.

   2. Grant of Copyright License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      copyright license to reproduce, prepare Derivative Works of,
      publicly display, publicly perform, sublicense, and distribute the
      Work and such Derivative Works in Source or Object form.

   3. Grant of Patent License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      (except as stated in this section) patent license to make, have made,
      use, offer to sell, sell, import, and otherwise transfer the Work,
      where such license applies only to those patent claims licensable
      by such Contributor that are necessarily infringed by their
      Contribution(s) alone or by combination of their Contribution(s)
      with the Work to which such Contribution(s) was submitted. If You
      institute patent litigation against any entity (including a
      cross-claim or counterclaim in a lawsuit) alleging that the Work
      or a Contribution incorporated within the Work constitutes direct
      or contributory patent infringement, then any patent licenses
      granted to You under this License for that Work shall terminate
      as of the date such litigation is filed.

   4. Redistribution. You may reproduce and distribute copies of the
      Work or Derivative Works thereof in any medium, with or without
      modifications, and in Source or Object form, provided that You
      meet the following conditions:

      (a) You must give any other recipients of the Work or
          Derivative Works a copy of this License; and

      (b) You must cause any modified files to carry prominent notices
          stating that You changed the files; and

      (c) You must retain, in the Source form of any Derivative Works
          that You distribute, all copyright, patent, trademark, and
          attribution notices from the Source form of the Work,
          excluding those notices that do not pertain to any part of
          the Derivative Works; and

      (d) If the Work includes a "NOTICE" text file as part of its
          distribution, then any Derivative Works that You distribute must
          include a readable copy of the attribution notices contained
          within such NOTICE file, excluding those notices that do not
          pertain to any part of the Derivative Works, in at least one
          of the following places: within a NOTICE text file distributed
          as part of the Derivative Works; within the Source form or
          documentation, if provided along with the Derivative Works; or,
          within a display generated by the Derivative Works, if and
          wherever such third-party notices normally appear. The contents
          of the NOTICE file are for informational purposes only and
          do not modify the License. You may add Your own attribution
          notices within Derivative Works that You distribute, alongside
          or as an addendum to the NOTICE text from the Work, provided
          that such additional attribution notices cannot be construed
          as modifying the License.

      You may add Your own copyright statement to Your modifications and
      may provide additional or different license terms and conditions
      for use, reproduction, or distribution of Your modifications, or
      for any such Derivative Works as a whole, provided Your use,
      reproduction, and distribution of the Work otherwise complies with
      the conditions stated in this License.

   5. Submission of Contributions. Unless You explicitly state otherwise,
      any Contribution intentionally submitted for inclusion in the Work
      by You to the Licensor shall be under the terms and conditions of
      this License, without any additional terms or conditions.
      Notwithstanding the above, nothing herein shall supersede or modify
      the terms of any separate license agreement you may have executed
      with Licensor regarding such Contributions.

   6. Trademarks. This License does not grant permission to use the trade
      names, trademarks, service marks, or product names of the Licensor,
      except as required for reasonable and customary use in describing the
      origin of the Work and reproducing the content of the NOTICE file.

   7. Disclaimer of Warranty. Unless required by applicable law or
      agreed to in writing, Licensor provides the Work (and each
      Contributor provides its Contributions) on an "AS IS" BASIS,
      WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or
      implied, including, without limitation, any warranties or conditions
      of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A
      PARTICULAR PURPOSE. You are solely responsible for determining the
      appropriateness of using or redistributing the Work and assume any
      risks associated with Your exercise of permissions under this License.

   8. Limitation of Liability. In no event and under no legal theory,
      whether in tort (including negligence), contract, or otherwise,
      unless required by applicable law (such as deliberate and grossly
      negligent acts) or agreed to in writing, shall any Contributor be
      liable to You for damages, including any direct, indirect, special,
      incidental, or consequential damages of any character arising as a
      result of this License or out of the use or inability to use the
      Work (including but not limited to damages for loss of goodwill,
      work stoppage, computer failure or malfunction, or any and all
      other commercial damages or losses), even if such Contributor
      has been advised of the possibility of such damages.

   9. Accepting Warranty or Additional Liability. While redistributing
      the Work or Derivative Works thereof, You may choose to offer,
      and charge a fee for, acceptance of support, warranty, indemnity,
      or other liability obligations and/or rights consistent with this
      License. However, in accepting such obligations, You may act only
      on Your own behalf and on Your sole responsibility, not on behalf
      of any other Contributor, and only if You agree to indemnify,
      defend, and hold each Contributor harmless for any liability
      incurred by, or claims asserted against, such Contributor by reason
      of your accepting any such warranty or additional liability.

   END OF TERMS AND CONDITIONS

   APPENDIX: How to apply the Apache License to your work.

      To apply the Apache License to your work, attach the following
      boilerplate notice, with the fields enclosed by brackets "[]"
      replaced with your own identifying information. (Don't include
      the brackets!)  The text should be enclosed in the appropriate
      comment syntax for the file format. We also recommend that a
      file or class name and description of purpose be included on the
      same "printed page" as the copyright notice for easier
      identification within third-party archives.

   Copyright 2019 Adobe

   Licensed under the Apache License, Version 2.0 (the "License");
   you may not use this file except in compliance with the License.
   You may obtain a copy of the License at

       http://www.apache.org/licenses/LICENSE-2.0

   Unless required by applicable law or agreed to in writing, software
   distributed under the License is distributed on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   See the License for the specific language governing permissions and
   limitations under the License.
*/
(()=>{var me=e=>{throw TypeError(e)};var A=(e,a,t)=>a.has(e)?me("Cannot add the same private member more than once"):a instanceof WeakSet?a.add(e):a.set(e,t);function b(e,a){return e-a*Math.floor(e/a)}var V=1721426;function y(e,a,t,r){a=D(e,a);let n=a-1,o=-2;return t<=2?o=0:x(a)&&(o=-1),V-1+365*n+Math.floor(n/4)-Math.floor(n/100)+Math.floor(n/400)+Math.floor((367*t-362)/12+o+r)}function x(e){return e%4===0&&(e%100!==0||e%400===0)}function D(e,a){return e==="BC"?1-a:a}function pe(e){let a="AD";return e<=0&&(a="BC",e=1-e),[a,e]}var be={standard:[31,28,31,30,31,30,31,31,30,31,30,31],leapyear:[31,29,31,30,31,30,31,31,30,31,30,31]},i=class{fromJulianDay(a){let t=a,r=t-V,n=Math.floor(r/146097),o=b(r,146097),s=Math.floor(o/36524),c=b(o,36524),d=Math.floor(c/1461),u=b(c,1461),P=Math.floor(u/365),le=n*400+s*100+d*4+P+(s!==4&&P!==4?1:0),[p,h]=pe(le),ue=t-y(p,h,1,1),S=2;t<y(p,h,3,1)?S=0:x(h)&&(S=1);let K=Math.floor(((ue+S)*12+373)/367),he=t-y(p,h,K,1)+1;return new $(p,h,K,he)}toJulianDay(a){return y(a.era,a.year,a.month,a.day)}getDaysInMonth(a){return be[x(a.year)?"leapyear":"standard"][a.month-1]}getMonthsInYear(a){return 12}getDaysInYear(a){return x(a.year)?366:365}getMaximumMonthsInYear(){return 12}getMaximumDaysInMonth(){return 31}getYearsInEra(a){return 9999}getEras(){return["BC","AD"]}isInverseEra(a){return a.era==="BC"}balanceDate(a){a.year<=0&&(a.era=a.era==="BC"?"AD":"BC",a.year=1-a.year)}constructor(){this.identifier="gregory"}};var _={"001":1,AD:1,AE:6,AF:6,AI:1,AL:1,AM:1,AN:1,AR:1,AT:1,AU:1,AX:1,AZ:1,BA:1,BE:1,BG:1,BH:6,BM:1,BN:1,BY:1,CH:1,CL:1,CM:1,CN:1,CR:1,CY:1,CZ:1,DE:1,DJ:6,DK:1,DZ:6,EC:1,EE:1,EG:6,ES:1,FI:1,FJ:1,FO:1,FR:1,GB:1,GE:1,GF:1,GP:1,GR:1,HR:1,HU:1,IE:1,IQ:6,IR:6,IS:1,IT:1,JO:6,KG:1,KW:6,KZ:1,LB:1,LI:1,LK:1,LT:1,LU:1,LV:1,LY:6,MC:1,MD:1,ME:1,MK:1,MN:1,MQ:1,MV:5,MY:1,NL:1,NO:1,NZ:1,OM:6,PL:1,QA:6,RE:1,RO:1,RS:1,RU:1,SD:6,SE:1,SI:1,SK:1,SM:1,SY:6,TJ:1,TM:1,TR:1,UA:1,UY:1,UZ:1,VA:1,VN:1,XK:1};function Y(e,a){return e.isEqual?.(a)??a.isEqual?.(e)??e.identifier===a.identifier}var ye={sun:0,mon:1,tue:2,wed:3,thu:4,fri:5,sat:6};function k(e,a,t){let r=e.calendar.toJulianDay(e),n=t?ye[t]:Me(a),o=Math.ceil(r+1-n)%7;return o<0&&(o+=7),o}function L(e,a){return e.calendar.toJulianDay(e)-a.calendar.toJulianDay(a)}function Q(e,a){return j(e)-j(a)}function j(e){return e.hour*36e5+e.minute*6e4+e.second*1e3+e.millisecond}var Z=null,xe=!1;function M(){return Z==null&&(Z=new Intl.DateTimeFormat().resolvedOptions().timeZone),Z}function W(){return xe}var z=new Map,O=new Map;function De(e){if(Intl.Locale){let t=z.get(e);return t||(t=new Intl.Locale(e).maximize().region,t&&z.set(e,t)),t}let a=e.split("-")[1];return a==="u"?void 0:a}function Me(e){let a=O.get(e);if(!a){if(Intl.Locale){let r=new Intl.Locale(e);if("getWeekInfo"in r&&(a=r.getWeekInfo(),a))return O.set(e,a),a.firstDay}let t=De(e);if(e.includes("-fw-")){let r=e.split("-fw-")[1].split("-")[0];r==="mon"?a={firstDay:1}:r==="tue"?a={firstDay:2}:r==="wed"?a={firstDay:3}:r==="thu"?a={firstDay:4}:r==="fri"?a={firstDay:5}:r==="sat"?a={firstDay:6}:a={firstDay:0}}else e.includes("-ca-iso8601")?a={firstDay:1}:a={firstDay:t&&_[t]||0};O.set(e,a)}return a.firstDay}function R(e){e=I(e,new i);let a=D(e.era,e.year);return te(a,e.month,e.day,e.hour,e.minute,e.second,e.millisecond)}function te(e,a,t,r,n,o,s){let c=new Date;return c.setUTCHours(r,n,o,s),c.setUTCFullYear(e,a-1,t),c.getTime()}function X(e,a){if(a==="UTC")return 0;if(e>0&&a===M()&&!W())return new Date(e).getTimezoneOffset()*-6e4;let{year:t,month:r,day:n,hour:o,minute:s,second:c}=re(e,a);return te(t,r,n,o,s,c,0)-Math.floor(e/1e3)*1e3}var ee=new Map;function re(e,a){let t=ee.get(a);t||(t=new Intl.DateTimeFormat("en-US",{timeZone:a,hour12:!1,era:"short",year:"numeric",month:"numeric",day:"numeric",hour:"numeric",minute:"numeric",second:"numeric"}),ee.set(a,t));let r=t.formatToParts(new Date(e)),n={};for(let o of r)o.type!=="literal"&&(n[o.type]=o.value);return{year:n.era==="BC"||n.era==="B"?-n.year+1:+n.year,month:+n.month,day:+n.day,hour:n.hour==="24"?0:+n.hour,minute:+n.minute,second:+n.second}}var ae=864e5;function ge(e,a,t,r){return(t===r?[t]:[t,r]).filter(o=>Ie(e,a,o))}function Ie(e,a,t){let r=re(t,a);return e.year===r.year&&e.month===r.month&&e.day===r.day&&e.hour===r.hour&&e.minute===r.minute&&e.second===r.second}function ne(e,a,t="compatible"){let r=g(e);if(a==="UTC")return R(r);if(a===M()&&t==="compatible"&&!W()){r=I(r,new i);let d=new Date,u=D(r.era,r.year);return d.setFullYear(u,r.month-1,r.day),d.setHours(r.hour,r.minute,r.second,r.millisecond),d.getTime()}let n=R(r),o=X(n-ae,a),s=X(n+ae,a),c=ge(r,a,n-o,n-s);if(c.length===1)return c[0];if(c.length>1)switch(t){case"compatible":case"earlier":return c[0];case"later":return c[c.length-1];case"reject":throw new RangeError("Multiple possible absolute times found")}switch(t){case"earlier":return Math.min(n-o,n-s);case"compatible":case"later":return Math.max(n-o,n-s);case"reject":throw new RangeError("No such absolute time found")}}function U(e,a,t="compatible"){return new Date(ne(e,a,t))}function g(e,a){let t=0,r=0,n=0,o=0;if("timeZone"in e)({hour:t,minute:r,second:n,millisecond:o}=e);else if("hour"in e&&!a)return e;return a&&({hour:t,minute:r,second:n,millisecond:o}=a),new m(e.calendar,e.era,e.year,e.month,e.day,t,r,n,o)}function I(e,a){if(Y(e.calendar,a))return e;let t=a.fromJulianDay(e.calendar.toJulianDay(e)),r=e.copy();return r.calendar=a,r.era=t.era,r.year=t.year,r.month=t.month,r.day=t.day,f(r),r}function w(e,a){let t=e.copy(),r="hour"in t?Ae(t,a):0;B(t,a.years||0),t.calendar.balanceYearMonth&&t.calendar.balanceYearMonth(t,e),t.month+=a.months||0,q(t),oe(t),t.day+=(a.weeks||0)*7,t.day+=a.days||0,t.day+=r,Ce(t),t.calendar.balanceDate&&t.calendar.balanceDate(t),t.year<1&&(t.year=1,t.month=1,t.day=1);let n=t.calendar.getYearsInEra(t);if(t.year>n){let s=t.calendar.isInverseEra?.(t);t.year=n,t.month=s?1:t.calendar.getMonthsInYear(t),t.day=s?1:t.calendar.getDaysInMonth(t)}t.month<1&&(t.month=1,t.day=1);let o=t.calendar.getMonthsInYear(t);return t.month>o&&(t.month=o,t.day=t.calendar.getDaysInMonth(t)),t.day=Math.max(1,Math.min(t.calendar.getDaysInMonth(t),t.day)),t}function B(e,a){e.calendar.isInverseEra?.(e)&&(a=-a),e.year+=a}function q(e){for(;e.month<1;)B(e,-1),e.month+=e.calendar.getMonthsInYear(e);let a=0;for(;e.month>(a=e.calendar.getMonthsInYear(e));)e.month-=a,B(e,1)}function Ce(e){for(;e.day<1;)e.month--,q(e),e.day+=e.calendar.getDaysInMonth(e);for(;e.day>e.calendar.getDaysInMonth(e);)e.day-=e.calendar.getDaysInMonth(e),e.month++,q(e)}function oe(e){e.month=Math.max(1,Math.min(e.calendar.getMonthsInYear(e),e.month)),e.day=Math.max(1,Math.min(e.calendar.getDaysInMonth(e),e.day))}function f(e){e.calendar.constrainDate&&e.calendar.constrainDate(e),e.year=Math.max(1,Math.min(e.calendar.getYearsInEra(e),e.year)),oe(e)}function Ee(e){let a={};for(let t in e)typeof e[t]=="number"&&(a[t]=-e[t]);return a}function v(e,a){return w(e,Ee(a))}function G(e,a){let t=e.copy();return a.era!=null&&(t.era=a.era),a.year!=null&&(t.year=a.year),a.month!=null&&(t.month=a.month),a.day!=null&&(t.day=a.day),f(t),t}function se(e,a){let t=e.copy();return a.hour!=null&&(t.hour=a.hour),a.minute!=null&&(t.minute=a.minute),a.second!=null&&(t.second=a.second),a.millisecond!=null&&(t.millisecond=a.millisecond),ce(t),t}function Se(e){e.second+=Math.floor(e.millisecond/1e3),e.millisecond=T(e.millisecond,1e3),e.minute+=Math.floor(e.second/60),e.second=T(e.second,60),e.hour+=Math.floor(e.minute/60),e.minute=T(e.minute,60);let a=Math.floor(e.hour/24);return e.hour=T(e.hour,24),a}function ce(e){e.millisecond=Math.max(0,Math.min(e.millisecond,999)),e.second=Math.max(0,Math.min(e.second,59)),e.minute=Math.max(0,Math.min(e.minute,59)),e.hour=Math.max(0,Math.min(e.hour,23))}function T(e,a){let t=e%a;return t<0&&(t+=a),t}function Ae(e,a){return e.hour+=a.hours||0,e.minute+=a.minutes||0,e.second+=a.seconds||0,e.millisecond+=a.milliseconds||0,Se(e)}function F(e,a,t,r){let n=e.copy();switch(a){case"era":{let o=e.calendar.getEras(),s=o.indexOf(e.era);if(s<0)throw new Error("Invalid era: "+e.era);s=l(s,t,0,o.length-1,r?.round),n.era=o[s],f(n);break}case"year":n.calendar.isInverseEra?.(n)&&(t=-t),n.year=l(e.year,t,-1/0,9999,r?.round),n.year===-1/0&&(n.year=1),n.calendar.balanceYearMonth&&n.calendar.balanceYearMonth(n,e);break;case"month":n.month=l(e.month,t,1,e.calendar.getMonthsInYear(e),r?.round);break;case"day":n.day=l(e.day,t,1,e.calendar.getDaysInMonth(e),r?.round);break;default:throw new Error("Unsupported field "+a)}return e.calendar.balanceDate&&e.calendar.balanceDate(n),f(n),n}function de(e,a,t,r){let n=e.copy();switch(a){case"hour":{let o=e.hour,s=0,c=23;if(r?.hourCycle===12){let d=o>=12;s=d?12:0,c=d?23:11}n.hour=l(o,t,s,c,r?.round);break}case"minute":n.minute=l(e.minute,t,0,59,r?.round);break;case"second":n.second=l(e.second,t,0,59,r?.round);break;case"millisecond":n.millisecond=l(e.millisecond,t,0,999,r?.round);break;default:throw new Error("Unsupported field "+a)}return n}function l(e,a,t,r,n=!1){if(n){e+=Math.sign(a),e<t&&(e=r);let o=Math.abs(a);a>0?e=Math.ceil(e/o)*o:e=Math.floor(e/o)*o,e>r&&(e=t)}else e+=a,e<t?e=r-(t-e-1):e>r&&(e=t+(e-r-1));return e}var Ze=["hours","minutes","seconds"],je=["years","months","weeks","days",...Ze];function ie(e){return`${String(e.hour).padStart(2,"0")}:${String(e.minute).padStart(2,"0")}:${String(e.second).padStart(2,"0")}${e.millisecond?String(e.millisecond/1e3).slice(1):""}`}function N(e){let a=I(e,new i),t;return a.era==="BC"?t=a.year===1?"0000":"-"+String(Math.abs(1-a.year)).padStart(6,"00"):t=String(a.year).padStart(4,"0"),`${t}-${String(a.month).padStart(2,"0")}-${String(a.day).padStart(2,"0")}`}function $e(e){return`${N(e)}T${ie(e)}`}function fe(e){let a=typeof e[0]=="object"?e.shift():new i,t;if(typeof e[0]=="string")t=e.shift();else{let s=a.getEras();t=s[s.length-1]}let r=e.shift(),n=e.shift(),o=e.shift();return[a,t,r,n,o]}var H,C=class C{constructor(...a){A(this,H);let[t,r,n,o,s]=fe(a);this.calendar=t,this.era=r,this.year=n,this.month=o,this.day=s,f(this)}copy(){return this.era?new C(this.calendar,this.era,this.year,this.month,this.day):new C(this.calendar,this.year,this.month,this.day)}add(a){return w(this,a)}subtract(a){return v(this,a)}set(a){return G(this,a)}cycle(a,t,r){return F(this,a,t,r)}toDate(a){return U(this,a)}toString(){return N(this)}compare(a){return L(this,a)}};H=new WeakMap;var $=C;var J,E=class E{constructor(...a){A(this,J);let[t,r,n,o,s]=fe(a);this.calendar=t,this.era=r,this.year=n,this.month=o,this.day=s,this.hour=a.shift()||0,this.minute=a.shift()||0,this.second=a.shift()||0,this.millisecond=a.shift()||0,f(this)}copy(){return this.era?new E(this.calendar,this.era,this.year,this.month,this.day,this.hour,this.minute,this.second,this.millisecond):new E(this.calendar,this.year,this.month,this.day,this.hour,this.minute,this.second,this.millisecond)}add(a){return w(this,a)}subtract(a){return v(this,a)}set(a){return G(se(this,a),a)}cycle(a,t,r){switch(a){case"era":case"year":case"month":case"day":return F(this,a,t,r);default:return de(this,a,t,r)}}toDate(a,t){return U(this,a,t)}toString(){return $e(this)}compare(a){let t=L(this,a);return t===0?Q(this,g(a)):t}};J=new WeakMap;var m=E;window.WOWCalendarDays=(e,a,t)=>{let r=new $(e,a,1),n=k(r,t,t==="ar"?"sat":t==="en"?"sun":"mon"),o=r.calendar.getDaysInMonth(r),s=Math.ceil((n+o)/7)*7;return Array.from({length:s},(c,d)=>{let u=d-n;return e===1&&a===1&&u<0||e===9999&&a===12&&u>=o?"":r.add({days:u}).toString()})};})();
