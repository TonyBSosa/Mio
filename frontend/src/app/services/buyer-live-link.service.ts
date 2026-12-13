import { Injectable, inject } from '@angular/core';
import { HttpClient,HttpHeaders } from '@angular/common/http';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';
export interface BuyerLinkState {available:boolean;linked:boolean;requiresTikTok?:boolean;source?:string;liveId?:string;provisional?:boolean;requiresReview?:boolean;challengeAvailable?:boolean;assistedReviewAvailable?:boolean;}
@Injectable({providedIn:'root'})
export class BuyerLiveLinkService {
  private http=inject(HttpClient);private auth=inject(AuthService);
  private options(){return {headers:new HttpHeaders({Authorization:'Bearer '+this.auth.getToken()})};}
  state(seller:string){return this.http.get<BuyerLinkState>(environment.apiUrl+'/buyer-live-link/'+encodeURIComponent(seller),this.options());}
  issue(seller:string){return this.http.post<{code?:string;expiresAt?:string;alreadyLinked?:boolean;source?:string}>(environment.apiUrl+'/buyer-live-link/'+encodeURIComponent(seller)+'/challenge',{},this.options());}
  review(seller:string){return this.http.post(environment.apiUrl+'/buyer-live-link/'+encodeURIComponent(seller)+'/review',{},this.options());}
}
